/**
 * The goal loop needs no extra machinery: records are the feedback, and these
 * are the signals a goal exposes along its serves edges. Steering is ordinary
 * work on the goals below.
 */
import type { Hash } from "./hash.ts";
import type { GoalId } from "./goal.ts";
import { failing } from "./measure.ts";
import { recordHash, type Record } from "./record.ts";
import { agreement, type Agreement } from "./judge.ts";
import { directionOf, forecast, gap, noiseBand, ratchet, series, trajectory, velocity, type Point, type Proposal, type Velocity } from "./series.ts";
import { openOverrides } from "./submit.ts";
import { isDue } from "./read.ts";
import type { Context } from "./context.ts";

export type Signals = {
  goal: GoalId;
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
};

export async function signals<C>(ctx: Context<C>, id: GoalId): Promise<Signals> {
  const goal = ctx.graph.get(id, "signals");
  const now = ctx.now();
  const records = await ctx.recordsFor(goal.id);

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
    drift: await drift(ctx, goal.id, records),
    friction: friction(records, now),
    sizing: sizing(records),
    calibration: judges(records).map((j) => agreement(records, j)),
    followUp: {
      overdueReview: isDue(goal, now, await ctx.records(goal.id)),
      unobserved: unobserved(records, now),
    },
  };
}

async function drift<C>(ctx: Context<C>, id: GoalId, records: Record[]): Promise<Signals["drift"]> {
  const falling = judges(records).filter((j) => {
    const v = velocity(trajectory(series(records, "judgment", { judge: j })), "up");
    return v !== null && !v.flat && v.perWeek < 0;
  });
  const holds = ctx.graph.servedBy(id).filter((g) => g.hold);
  let holdsPass = holds.length > 0;
  for (const h of holds) {
    const last = [...(await ctx.recordsFor(h.id))].reverse().find((r) => r.kind === "land" || r.kind === "observe");
    if (!last || failing(last.results).length) holdsPass = false;
  }
  return { falling, holdsPass, drifting: falling.length > 0 && holdsPass };
}

function friction(records: Record[], now: Date): Signals["friction"] {
  const lands = records.filter((r) => r.kind === "land" || r.kind === "override").length;
  const rejects = records.filter((r) => r.kind === "reject");
  const blocksByHold: { [hold: GoalId]: number } = {};
  for (const r of rejects) for (const f of failing(r.results)) blocksByHold[f.goal] = (blocksByHold[f.goal] ?? 0) + 1;
  const open = openOverrides(records);
  const oldest = open[0]?.record.at;
  return {
    lands,
    rejections: rejects.length,
    rejectRate: lands + rejects.length ? rejects.length / (lands + rejects.length) : null,
    blocksByHold,
    overrides: { open: open.length, oldestHours: oldest ? (now.getTime() - new Date(oldest).getTime()) / 3_600_000 : null },
  };
}

function sizing(records: Record[]): Signals["sizing"] {
  return records
    .filter((r) => r.kind === "claim" && r.claim)
    .map((c) => {
      const scope = c.claim!.scope;
      const later = records.filter((r) => r.at > c.at);
      const land = later.find((r) => (r.kind === "land" || r.kind === "override") && r.scope === scope);
      const expired = !land && later.some((r) => r.kind === "checkpoint" && r.claim?.scope === scope && r.why.startsWith("expired:"));
      return { scope, estimate: c.claim!.estimate, hours: land ? (new Date(land.at).getTime() - new Date(c.at).getTime()) / 3_600_000 : null, expired };
    });
}

function unobserved(records: Record[], now: Date): Signals["followUp"]["unobserved"] {
  return records
    .filter((r) => (r.kind === "land" || r.kind === "override") && r.expect && new Date(r.expect.observableBy) <= now)
    .filter((land) => !records.some((r) => r.kind === "observe" && r.at > land.expect!.observableBy))
    .map((r) => ({ record: recordHash(r), outcome: r.expect!.outcome, observableBy: r.expect!.observableBy }));
}

const judges = (records: Record[]): string[] =>
  [...new Set(records.filter((r) => r.kind === "judgment" && r.judgment && !r.judgment.judge.startsWith("op:")).map((r) => r.judgment!.judge))];
