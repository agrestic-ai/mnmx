/**
 * The goal loop needs no extra machinery: records are the feedback, and these
 * are the signals a goal exposes along its serves edges. Each goal computes its
 * own, and rolls up which of the goals serving it need attention, so a goal
 * with no measure of its own, such as a principle, still sees the work done
 * for it. Steering is ordinary work on the goals below.
 */
import type { Hash } from "./hash.ts";
import type { Goal, GoalId } from "./goal.ts";
import { failing } from "./measure.ts";
import { landed, recordHash, type Record } from "./record.ts";
import { agreement, type Agreement } from "./judge.ts";
import { directionOf, forecast, gap, noiseBand, ratchet, series, trajectory, velocity, type Point, type Proposal, type Velocity } from "./series.ts";
import { historyState, type HistoryState } from "./history.ts";
import { reviewDue } from "./read.ts";
import { hoursBetween, past, type Context } from "./context.ts";
import { isPerson } from "./signing.ts";
import { reviewProgress, type ProgressReview, type ProgressAttempt } from "./progress.ts";

export type Signals = {
  goal: GoalId;
  /** Recent work on this outcome, including work on goals that serve it. */
  progress: ProgressReview;
  /** Active branches with no observed lands during an otherwise busy week. */
  withoutRecentWork: GoalId[];
  /** The goal's own quantity, when it has one. */
  quantity: {
    measure: string;
    trajectory: Point[];
    velocity: Velocity | null;
    gap: number | null;
    /** Unknown until the measure declares one or a head is re-measured. */
    band: number | null;
    forecast: { from: Date; to: Date } | null;
    ratchet: Proposal | null;
  } | null;
  /** A gap still open with velocity near zero. */
  stalled: boolean;
  /** An aspire-goal falling while the holds that serve it pass. */
  drift: { falling: string[]; holdsPass: boolean; drifting: boolean };
  friction: {
    lands: number;
    rejections: number;
    rejectRate: number | null;
    /** How often each hold blocked work. */
    blocksByHold: { [hold: GoalId]: number };
    overrides: { open: number; oldestHours: number | null };
  };
  /** Claim estimates against actual outcomes. */
  sizing: Array<{ scope: string; estimate: string; hours: number | null; expired: boolean }>;
  calibration: Agreement[];
  followUp: {
    overdueReview: boolean;
    /** Lands whose expected outcome was never checked. */
    unobserved: Array<{ record: Hash; outcome: string; observableBy: string }>;
  };
  /** The goals serving this one, directly or transitively, that need attention, by what is wrong. */
  rollup: Rollup;
};

export type Rollup = {
  stalled: GoalId[];
  drifting: GoalId[];
  overdue: GoalId[];
  /** Their latest land, override or observe has a failing result of theirs. */
  failing: GoalId[];
  /** An open override bypasses their hold, or, for a workspace goal, landed on it. */
  overridden: GoalId[];
};

type Own = Omit<Signals, "rollup" | "progress" | "withoutRecentWork">;
type SignalHistory = { records: Record[]; state: HistoryState };
type Histories = (id: GoalId) => Promise<SignalHistory>;

export async function signals<C>(ctx: Context<C>, id: GoalId): Promise<Signals> {
  const goal = ctx.graph.get(id, "signals");
  // Aggregate histories include measurements from governed workspaces. Keep
  // them local to this calculation; chain reviews still use the goal's own history.
  const cache = new Map<GoalId, Promise<SignalHistory>>();
  const histories: Histories = (id) => {
    let pending = cache.get(id);
    if (!pending) {
      pending = ctx.recordsFor(id).then((records) => ({ records, state: historyState(records) }));
      cache.set(id, pending);
    }
    return pending;
  };
  const rollup: Rollup = { stalled: [], drifting: [], overdue: [], failing: [], overridden: [] };
  for (const g of ctx.graph.below(goal.id)) {
    const s = await own(ctx, g.id, histories);
    if (s.stalled) rollup.stalled.push(g.id);
    if (s.drift.drifting) rollup.drifting.push(g.id);
    if (s.followUp.overdueReview) rollup.overdue.push(g.id);
    const { state } = await histories(g.id);
    if (failingNow(g, state.lastMeasured)) rollup.failing.push(g.id);
    if (state.open.some((o) => g.workspace !== undefined || o.override.holds.includes(g.id))) rollup.overridden.push(g.id);
  }
  const current = await own(ctx, goal.id, histories);
  // A governing goal and the workspace it governs can share the same records.
  // Count each signed land once. Only the outcome's own target series can
  // establish movement. Passing a downstream check carries no such implication.
  const attempts = new Map<Hash, ProgressAttempt>();
  const now = ctx.now();
  const recent = new Set<GoalId>();
  const below = ctx.graph.below(goal.id);
  for (const g of [goal, ...below]) {
    for (const record of (await histories(g.id)).records) {
      if (!landed(record)) continue;
      const timestamp = Date.parse(record.at);
      const age = now.getTime() - timestamp;
      if (age < 0 || age >= 30 * 86400000) continue;
      if (age < 7 * 86400000) recent.add(g.id);
      const id = recordHash(record);
      attempts.set(id, { id, at: new Date(timestamp).toISOString() });
    }
  }
  if (goal.target !== undefined && current.quantity) {
    const sign = directionOf(goal) === "up" ? 1 : -1;
    let previous: number | undefined;
    for (const point of current.quantity.trajectory) {
      const attempt = attempts.get(point.record);
      if (attempt && previous !== undefined) attempt.change = sign * (point.value - previous);
      previous = point.value;
    }
  }
  const open = goal.state !== "finished" && goal.state !== "stopped" && current.quantity?.gap !== 0;
  const progress = reviewProgress({ asOf: now.toISOString(), attempts: [...attempts.values()], open });
  const withoutRecentWork = open && progress.windows[0]!.attempts >= 4
    ? below.filter(g => g.state === "active" && !recent.has(g.id)
        && !ctx.graph.below(g.id).some(child => recent.has(child.id))).map(g => g.id)
    : [];
  return { ...current, progress, withoutRecentWork, rollup };
}

/** A workspace goal fails on any of its results; any other goal on the results named after it. */
function failingNow(g: Goal, last: Record | null): boolean {
  return !!last && failing(last.results).some((r) => g.workspace !== undefined || r.goal === g.id);
}

async function own<C>(ctx: Context<C>, id: GoalId, histories: Histories): Promise<Own> {
  const goal = ctx.graph.get(id, "signals");
  const now = ctx.now();
  const { records, state } = await histories(goal.id);

  let quantity: Signals["quantity"] = null;
  if (goal.measure?.kind === "quantity") {
    const m = goal.measure;
    const direction = directionOf(goal);
    const select = { version: m.version, unit: m.unit };
    const smoothed = trajectory(series(records, m.from, select));
    const v = velocity(smoothed, direction);
    const remaining = goal.target !== undefined ? gap(smoothed, goal.target, direction) : null;
    quantity = {
      measure: m.from,
      trajectory: smoothed,
      velocity: v,
      gap: remaining,
      band: noiseBand(records, m.from, m.noise, select),
      forecast: forecast(remaining, v, now),
      ratchet: ratchet(goal, records),
    };
  }
  const stalled = quantity !== null && (quantity.gap ?? 0) > 0 && (quantity.velocity === null || quantity.velocity.flat || quantity.velocity.perWeek <= 0);

  return {
    goal: goal.id,
    quantity,
    stalled,
    drift: await drift(ctx, goal.id, records, histories),
    friction: friction(records, state, now),
    sizing: sizing(records),
    calibration: judges(records).map((j) => agreement(records, j)),
    followUp: {
      overdueReview: reviewDue(goal, now, (await ctx.history(goal.id)).nextReview(goal)),
      unobserved: unobserved(records, now),
    },
  };
}

async function drift<C>(ctx: Context<C>, id: GoalId, records: Record[], histories: Histories): Promise<Signals["drift"]> {
  const falling = judges(records).filter((j) => {
    const v = velocity(trajectory(series(records, "judgment", { judge: j })), "up");
    return v !== null && !v.flat && v.perWeek < 0;
  });
  const holds = ctx.graph.servedBy(id).filter((g) => g.hold);
  let holdsPass = holds.length > 0;
  for (const h of holds) {
    const last = (await histories(h.id)).state.lastMeasured;
    if (!last || failing(last.results).length) holdsPass = false;
  }
  return { falling, holdsPass, drifting: falling.length > 0 && holdsPass };
}

function friction(records: Record[], state: HistoryState, now: Date): Signals["friction"] {
  const lands = records.filter(landed).length;
  const rejects = records.filter((r) => r.kind === "reject");
  const blocksByHold: { [hold: GoalId]: number } = {};
  for (const r of rejects) for (const f of failing(r.results)) blocksByHold[f.goal] = (blocksByHold[f.goal] ?? 0) + 1;
  const open = state.open;
  const oldest = open[0]?.record.at;
  return {
    lands,
    rejections: rejects.length,
    rejectRate: lands + rejects.length ? rejects.length / (lands + rejects.length) : null,
    blocksByHold,
    overrides: { open: open.length, oldestHours: oldest ? hoursBetween(oldest, now) : null },
  };
}

function sizing(records: Record[]): Signals["sizing"] {
  return records
    .filter((r) => r.kind === "claim" && r.claim)
    .map((c) => {
      const scope = c.claim!.scope;
      const later = records.filter((r) => r.goal === c.goal && r.at > c.at);
      const land = later.find((r) => landed(r) && r.scope === scope);
      const expired = !land && later.some((r) => r.kind === "checkpoint" && r.claim?.scope === scope && r.claim.ended === "expired");
      return { scope, estimate: c.claim!.estimate, hours: land ? hoursBetween(c.at, land.at) : null, expired };
    });
}

function unobserved(records: Record[], now: Date): Signals["followUp"]["unobserved"] {
  return records
    .filter((r) => landed(r) && r.expect && past(r.expect.observableBy, now))
    .filter((land) => !records.some((r) => r.goal === land.goal && r.kind === "observe" && r.at > land.expect!.observableBy))
    .map((r) => ({ record: recordHash(r), outcome: r.expect!.outcome, observableBy: r.expect!.observableBy }));
}

const judges = (records: Record[]): string[] =>
  [...new Set(records.filter((r) => r.kind === "judgment" && r.judgment && !isPerson(r.judgment.judge)).map((r) => r.judgment!.judge))];
