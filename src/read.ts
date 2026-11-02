/**
 * `read` is how a harness sees a goal: what it is, where it stands, what it
 * owes, and whether its head is certified. Certified means the head has a
 * passing record whose lock matches today's resolution.
 */
import type { Hash } from "./hash.ts";
import { describe, facets, needsReview, type Facet, type Goal, type GoalId, type Review } from "./goal.ts";
import { overall } from "./measure.ts";
import { landed, type Override, type Record } from "./record.ts";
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
  const records = await ctx.records(goal.id);
  const open = openOverrides(records);
  const head = goal.workspace ? await ctx.store.head(goal.workspace) : null;

  const view: View = {
    goal,
    facets: facets(goal),
    summary: describe(goal),
    due: isDue(goal, now, records),
    lock: resolution.lock,
    obligations: resolution.obligations.map(serializeObligation),
    certification: goal.workspace ? certification(records, head, resolution.lock, open.length > 0) : "none",
    latest: records.at(-1) ?? null,
    lastLand: [...records].reverse().find(landed) ?? null,
    overrides: { open: open.map((o) => o.override), frozen: open.some((o) => new Date(o.override.expires) <= now) },
    claims: await ctx.store.claimed(goal.id),
  };
  const review = nextReview(goal, records);
  if (review) view.nextReview = review;
  if (goal.workspace) view.workspace = { name: goal.workspace, head };
  return view;
}

/**
 * Landing is not success: the latest land's expectation is the goal's next
 * review until an observe has looked at it; then the goal file's review stands.
 */
export function nextReview(goal: Goal, records: Record[]): Review | undefined {
  const at = records.findLastIndex(landed);
  const land = at >= 0 ? records[at] : undefined;
  if (land?.review && !records.slice(at + 1).some((r) => r.kind === "observe")) return land.review;
  return goal.nextReview;
}

function certification(records: Record[], head: Hash | null, lock: Hash, overridden: boolean): Certification {
  if (!head) return "uncertified";
  const atHead = [...records].reverse().find((r) => r.head === head && (r.kind === "land" || r.kind === "override" || r.kind === "observe"));
  if (!atHead) return "uncertified";
  if (atHead.kind === "override" && overridden) return "overridden";
  if (atHead.lock !== lock) return "stale";
  return overall(atHead.results) === "pass" ? "certified" : "failing";
}

export function isDue(goal: Goal, now: Date, records: Record[] = []): boolean {
  const review = nextReview(goal, records);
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
    const records = await ctx.records(g.id);
    const review = nextReview(g, records);
    if (!review) continue;
    if (isDue(g, now, records)) out.due.push(g);
    else if (!("at" in review)) out.waitingOn.push({ goal: g, review });
  }
  return out;
}
