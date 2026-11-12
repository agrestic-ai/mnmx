import { resolveContext, type ResolvedGoalContext } from "./goal-context.ts";
/**
 * `read` is how a harness sees a goal: what it is, where it stands, what it
 * owes, and whether its head is certified. Certified means the head has a
 * passing record whose lock matches today's resolution.
 */
import { historyState } from "./history.ts";
import { dependencyReadiness, type DependencyReadiness } from "./dependencies.ts";
import type { Hash } from "./hash.ts";
import { describe, facets, needsReview, type Facet, type Goal, type GoalId, type Review } from "./goal.ts";
import { overall } from "./measure.ts";
import { type Override, type Record } from "./record.ts";
import { serializeObligation, type SerializedObligation } from "./resolve.ts";
import type { ClaimLock } from "./store/store.ts";
import { past, type Context } from "./context.ts";

export type Certification =
  | "certified" // head measured passing against today's lock
  | "stale" // head measured, but a governing bound has moved since
  | "failing" // head measured against today's lock and does not pass
  | "overridden" // head landed by break-glass; the override is still open
  | "uncertified" // nothing measured at this head
  | "none"; // no workspace

export type View = {
  goal: Goal;
  context?: ResolvedGoalContext;
  /** Prerequisite readiness only, independent of lifecycle and certification. */
  dependencies: DependencyReadiness;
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
  const history = await ctx.history(goal.id);
  const open = history.open;
  const review = history.nextReview(goal);
  const head = goal.workspace ? await ctx.store.head(goal.workspace) : null;

  const view: View = {
    goal,
    dependencies: dependencyReadiness(ctx.graph, id),
    facets: facets(goal),
    summary: describe(goal),
    due: reviewDue(goal, now, review),
    lock: resolution.lock,
    obligations: resolution.obligations.map(serializeObligation),
    certification: goal.workspace ? certification(head ? history.measuredHeads.get(head) : undefined, head, resolution.lock, open.length > 0) : "none",
    latest: history.records.at(-1) ?? null,
    lastLand: history.lastLand,
    overrides: { open: open.map((o) => o.override), frozen: open.some((o) => past(o.override.expires, now)) },
    claims: await ctx.store.claimed(goal.id),
  };
  const context = resolveContext(ctx.graph, id);
  if (context) view.context = context;
  if (review) view.nextReview = review;
  if (goal.workspace) view.workspace = { name: goal.workspace, head };
  return view;
}

/**
 * Landing is not success: the latest land's expectation is the goal's next
 * review until an observe has looked at it; then the goal file's review stands.
 */
export function nextReview(goal: Goal, records: Record[]): Review | undefined {
  return historyState(records).nextReview(goal);
}

function certification(atHead: Record | undefined, head: Hash | null, lock: Hash, overridden: boolean): Certification {
  if (!head) return "uncertified";
  if (!atHead) return "uncertified";
  if (atHead.kind === "override" && overridden) return "overridden";
  if (atHead.lock !== lock) return "stale";
  return overall(atHead.results) === "pass" ? "certified" : "failing";
}

export function isDue(goal: Goal, now: Date, records: Record[] = []): boolean {
  const review = nextReview(goal, records);
  return reviewDue(goal, now, review);
}

export function reviewDue(goal: Goal, now: Date, review?: Review): boolean {
  return needsReview(goal.state) && review !== undefined && "at" in review && new Date(review.at) <= now;
}

export type Due = { due: Goal[]; waitingOn: Array<{ goal: Goal; review: Review }> };

/**
 * Standing goals need no constantly running agent: a harness asks what is due.
 * Reviews on an event or new evidence are listed as waiting; the harness knows
 * when those happen.
 */
export async function due<C>(ctx: Context<C>): Promise<Due> {
  const now = ctx.now();
  const out: Due = { due: [], waitingOn: [] };
  for (const g of ctx.graph.all()) {
    if (!needsReview(g.state)) continue;
    const history = await ctx.history(g.id);
    const review = history.nextReview(g);
    if (!review) continue;
    if (reviewDue(g, now, review)) out.due.push(g);
    else if (!("at" in review)) out.waitingOn.push({ goal: g, review });
  }
  return out;
}
