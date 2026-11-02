/**
 * `read` is how a harness sees a goal: what it is, where it stands, what it
 * owes, and whether its head is certified. Certified means the head has a
 * passing record whose lock matches today's resolution.
 */
import type { Hash } from "./hash.ts";
import { describe, facets, needsReview, type Facet, type Goal, type GoalId, type Review } from "./goal.ts";
import { overall } from "./measure.ts";
import type { Override, Record } from "./record.ts";
import { serializeObligation, type SerializedObligation } from "./resolve.ts";
import type { ClaimLock } from "./store/store.ts";
import { openOverrides } from "./submit.ts";
import type { Context } from "./context.ts";

export type Certification =
  | "certified" // head measured passing against today's lock
  | "stale" // head measured, but a governing bound has moved since
  | "failing" // head measured against today's lock and does not pass
  | "overridden" // head landed by break-glass; the override is still open
  | "uncertified" // nothing measured at this head
  | "none"; // no workspace

export type View = {
  goal: Goal;
  facets: Facet[];
  summary: string;
  nextReview?: Review;
  /** Due now (a timed review in the past). */
  due: boolean;
  workspace?: { name: string; head: Hash | null };
  lock: Hash;
  obligations: SerializedObligation[];
  certification: Certification;
  latest: Record | null;
  lastLand: Record | null;
  overrides: { open: Override[]; frozen: boolean };
  claims: ClaimLock[];
};

export async function read<C>(ctx: Context<C>, id: GoalId): Promise<View> {
  const goal = ctx.graph.get(id, "read");
  const now = ctx.now();
  const resolution = ctx.resolve(goal.id);
  const records = await ctx.store.records(goal.id);
  const open = openOverrides(records);
  const head = goal.workspace ? await ctx.store.head(goal.workspace) : null;

  const view: View = {
    goal,
    facets: facets(goal),
    summary: describe(goal),
    due: isDue(goal, now),
    lock: resolution.lock,
    obligations: resolution.obligations.map(serializeObligation),
    certification: goal.workspace ? certification(records, head, resolution.lock, open.length > 0) : "none",
    latest: records.at(-1) ?? null,
    lastLand: [...records].reverse().find((r) => r.kind === "land" || r.kind === "override") ?? null,
    overrides: { open: open.map((o) => o.override), frozen: open.some((o) => new Date(o.override.expires) <= now) },
    claims: await ctx.store.claimed(goal.id),
  };
  if (goal.nextReview) view.nextReview = goal.nextReview;
  if (goal.workspace) view.workspace = { name: goal.workspace, head };
  return view;
}

function certification(records: Record[], head: Hash | null, lock: Hash, overridden: boolean): Certification {
  if (!head) return "uncertified";
  const atHead = [...records].reverse().find((r) => r.head === head && (r.kind === "land" || r.kind === "override" || r.kind === "observe"));
  if (!atHead) return "uncertified";
  if (atHead.kind === "override" && overridden) return "overridden";
  if (atHead.lock !== lock) return "stale";
  return overall(atHead.results) === "pass" ? "certified" : "failing";
}

export function isDue(goal: Goal, now: Date): boolean {
  return needsReview(goal.state) && goal.nextReview !== undefined && "at" in goal.nextReview && new Date(goal.nextReview.at) <= now;
}

/**
 * Standing goals need no constantly running agent: a harness asks what is due.
 * Reviews on an event or new evidence are listed as waiting; the harness knows
 * when those happen.
 */
export function due<C>(ctx: Context<C>): { due: Goal[]; waitingOn: Array<{ goal: Goal; review: Review }> } {
  const now = ctx.now();
  const out: { due: Goal[]; waitingOn: Array<{ goal: Goal; review: Review }> } = { due: [], waitingOn: [] };
  for (const g of ctx.graph.all()) {
    if (!needsReview(g.state) || !g.nextReview) continue;
    if (isDue(g, now)) out.due.push(g);
    else if (!("at" in g.nextReview)) out.waitingOn.push({ goal: g, review: g.nextReview });
  }
  return out;
}
