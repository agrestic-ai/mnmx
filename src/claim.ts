/**
 * Work is planned as a claim, carried out privately, and landed as a submit.
 * A claim is a ref: creating one that exists fails, so the first claimant holds
 * the lock. Checkpoints on the private branch let another run resume the claim
 * without the first conversation; an expired claim is released, rescoped, and
 * nothing from it lands.
 */
import { randomUUID } from "node:crypto";
import { hashOf, type Hash } from "./hash.ts";
import { GoalError, refSafe, type GoalId } from "./goal.ts";
import { dependencyReadiness, dependencyBlocks, dependencyEvidence } from "./dependencies.ts";
import type { Record } from "./record.ts";
import { accountable, type Actor, type Signer } from "./signing.ts";
import { Contention, type ClaimLock } from "./store/store.ts";
import { hours, past, type Context } from "./context.ts";

export type ClaimRequest = {
  goal: GoalId;
  /** What this piece of work covers; the lock is per goal and scope. */
  scope: string;
  actor: Signer;
  onBehalfOf?: Actor;
  /** A sizing estimate in the harness's own units; compared with outcomes later. */
  estimate: string;
  /** The observation this work expects to change. */
  expects: string;
  /** Hours until the claim expires unfinished. */
  ttlHours?: number;
  branch?: string;
  why: string;
};

export type Claimed = { held: true; lock: ClaimLock; record: Record };
export type Held = { held: false; by: ClaimLock; expired: boolean };

export async function claim(ctx: Context, req: ClaimRequest): Promise<Claimed | Held> {
  return acquire(ctx, req);
}

async function acquire(ctx: Context, req: ClaimRequest, item?: { id: string; head: Hash | null; worker?: string }): Promise<Claimed | Held> {
  const goal = ctx.graph.get(req.goal, "claim");
  if (goal.state !== "active") throw new Error(`goal "${goal.id}" is ${goal.state}; only active goals take claims`);
  const dependencies = dependencyReadiness(ctx.graph, goal.id);
  if (!dependencies.satisfied) throw new GoalError(dependencyBlocks(goal.id, dependencies).join("\n"));
  refSafe("claim scope", req.scope);
  const now = ctx.now();
  const onBehalfOf = accountable(req.actor.id, req.onBehalfOf, ctx.trust);
  const expires = hours(req.ttlHours ?? 24, now);

  const existing = await holder(ctx, goal.id, req.scope);
  if (existing) return { held: false, by: existing, expired: past(existing.body.expires, now) };
  const identity = item ? {queueItem: item.id} : {};
  const worker = item?.worker ? {worker: item.worker} : {};
  const lock = await ctx.store.prepareClaim(goal.id, req.scope, {
    goal: goal.id, scope: req.scope, actor: req.actor.id, onBehalfOf, expires, nonce: randomUUID(), ...identity, ...worker,
  });

  try {
    const [record] = await ctx.commit([{
      body: {
        kind: "claim",
        requestId: `claim:${goal.id}/${req.scope}@${lock.token}`,
        goal: goal.id,
        actor: req.actor.id,
        onBehalfOf,
        serves: [goal.id],
        why: req.why,
        inputs: [],
        results: [],
        ...dependencyEvidence(dependencies),
        ...identity,
        claim: { scope: req.scope, ...worker, estimate: req.estimate, expects: req.expects, expires, ...(req.branch ? { branch: req.branch } : {}) },
      },
      actor: req.actor,
    }], [{ op: "claim", goal: goal.id, scope: req.scope, lock }], item ? new Map([[req.goal, item.head]]) : undefined);
    return { held: true, lock, record: record! };
  } catch (e) {
    if (!(e instanceof Contention)) throw e;
    const by = await holder(ctx, goal.id, req.scope);
    if (!by) throw e;
    return { held: false, by, expired: past(by.body.expires, now) };
  }
}

/** The project supplies eligible items in priority order. IDs stay fixed across edits and reordering. */
export type QueueItem = { id: string; expects: string; estimate?: string };
export type ClaimNextRequest = Pick<ClaimRequest, "goal" | "actor" | "onBehalfOf" | "ttlHours" | "branch" | "why"> & {
  items: readonly QueueItem[];
  /** Human-readable worker or chat identity when workers share a signer. */
  worker?: string;
  mode?: "ordered" | "parallel";
};
type BusyItem = { item: QueueItem; owner: Actor; expires: string; worker?: string; checkpoint?: Hash };
export type ClaimNextResult =
  | { status: "claimed"; item: QueueItem; scope: string; token: string; expires: string; checkpoint?: Hash }
  | { status: "held"; held: BusyItem[] }
  | { status: "empty" };

export function queueScope(id: string): string {
  if (typeof id !== "string" || !id.trim() || id.trim() !== id) throw new GoalError("queue item ID must be a nonempty string without surrounding whitespace");
  // Tracker IDs can contain slashes or vary only in case on a case-insensitive Git filesystem.
  return "item-" + hashOf(id);
}

export async function claimNext(ctx: Context, req: ClaimNextRequest): Promise<ClaimNextResult> {
  ctx.graph.get(req.goal, "claim-next");
  if (!Array.isArray(req.items) || (req.mode !== undefined && !["ordered", "parallel"].includes(req.mode))) {
    throw new GoalError("claim-next needs an ordered list of items and an ordered or parallel mode");
  }
  if (req.ttlHours !== undefined && (!Number.isFinite(req.ttlHours) || req.ttlHours <= 0)) throw new GoalError("claim TTL must be positive");
  if (req.worker !== undefined && (typeof req.worker !== "string" || !req.worker.trim())) throw new GoalError("worker label must be nonempty");
  const items: QueueItem[] = req.items.map(item => ({...item}));
  const ids = new Set<string>();
  for (const item of items) {
    queueScope(item.id);
    if (ids.has(item.id)) throw new GoalError("duplicate queue item ID: " + item.id);
    if (typeof item.expects !== "string" || !item.expects.trim()) throw new GoalError("queue item needs an expected outcome: " + item.id);
    if (item.estimate !== undefined && typeof item.estimate !== "string") throw new GoalError("invalid estimate for " + item.id);
    ids.add(item.id);
  }
  const held: BusyItem[] = [];
  let history = await ctx.history(req.goal);
  for (const item of items) {
    const scope = queueScope(item.id);
    const attempts = 8;
    for (let attempt = 0; ; attempt++) {
      if (attempt >= attempts) throw new Contention("queue changed repeatedly; retry claim-next");
      if (attempt > 0) history = await ctx.history(req.goal);
      if (history.completedQueueItems.has(item.id)) break;
      try {
        // Bind acquisition to the ledger tip that showed this item still open.
        const head = history.head;
        const acquisition = {id: item.id, head, ...(req.worker && {worker: req.worker})};
        const result = await acquire(ctx, {
          ...req, scope, expects: item.expects, estimate: item.estimate ?? "unsized",
        }, acquisition);
        const checkpoint = history.queueCheckpoints.get(item.id);
        if (result.held) {
          return {status: "claimed", item, scope, token: result.lock.token, expires: result.lock.body.expires, ...(checkpoint && {checkpoint})};
        }
        if (result.expired) {
          await release(ctx, {...req, scope, token: result.by.token, why: "Release expired queue claim for " + item.id});
          continue;
        }
        history = await ctx.history(req.goal);
        if (history.completedQueueItems.has(item.id)) break;
        if (history.head !== head) continue;
        const busy: BusyItem = {item, owner: result.by.body.actor, expires: result.by.body.expires};
        if (result.by.body.worker) busy.worker = result.by.body.worker;
        if (checkpoint) busy.checkpoint = checkpoint;
        held.push(busy);
        if (req.mode !== "parallel") return {status: "held", held};
        break;
      } catch (error) {
        if (!(error instanceof Contention) || attempt === attempts - 1) throw error;
      }
    }
  }
  return held.length ? {status: "held", held} : {status: "empty"};
}

export type CheckpointRequest = {
  goal: GoalId;
  scope: string;
  actor: Signer;
  onBehalfOf?: Actor;
  token?: string;
  /** The private branch state reached. */
  head: Hash;
  why: string;
};

/** Progress another run can resume from. Requires the claim to be held by this actor, and live. */
export async function checkpoint(ctx: Context, req: CheckpointRequest): Promise<Record> {
  const auth = await authority(ctx, req.goal, req.scope, req.actor.id, req.token);
  if ("reason" in auth) throw new Error(`cannot checkpoint ${auth.reason}`);
  const lock = auth.lock;
  const [record] = await ctx.commit([{
    body: {
      kind: "checkpoint",
      ...(lock.body.queueItem && {queueItem: lock.body.queueItem}),
      requestId: `checkpoint:${req.goal}/${req.scope}@${req.head}`,
      goal: req.goal,
      head: req.head,
      actor: req.actor.id,
      onBehalfOf: accountable(req.actor.id, req.onBehalfOf, ctx.trust),
      serves: [req.goal],
      why: req.why,
      inputs: [],
      results: [],
      claim: { scope: req.scope, estimate: "", expects: "", expires: lock.body.expires },
    },
    actor: req.actor,
  }], [{ op: "verify-claim", goal: req.goal, scope: req.scope, token: lock.token }]);
  return record!;
}

export type ReleaseRequest = { token?: string; goal: GoalId; scope: string; actor: Signer; onBehalfOf?: Actor; why: string };

/**
 * Give a claim back. The holder may release at any time; anyone may release an
 * expired claim. The ref goes and the record lands in one write, so a release
 * is never unrecorded. Its checkpoints stay on the chain; nothing from it has landed.
 */
export async function release(ctx: Context, req: ReleaseRequest): Promise<boolean> {
  const lock = await holder(ctx, req.goal, req.scope);
  if (!lock) return false;
  if (req.token !== undefined && req.token !== lock.token) return false;
  if (lock.body.queueItem && req.token !== lock.token) throw new Error("queue claim release requires its acquisition token");
  const expired = past(lock.body.expires, ctx.now());
  if (!expired && lock.body.actor !== req.actor.id) {
    throw new Error(`${req.goal}/${req.scope} is held by ${lock.body.actor} until ${lock.body.expires}`);
  }
  const entry = {
    body: {
      kind: "checkpoint" as const,
      requestId: `release:${req.goal}/${req.scope}@${lock.token}`,
      goal: req.goal,
      actor: req.actor.id,
      onBehalfOf: accountable(req.actor.id, req.onBehalfOf, ctx.trust),
      serves: [req.goal],
      why: req.why,
      inputs: [],
      results: [],
      claim: { scope: req.scope, estimate: "", expects: "", expires: lock.body.expires, ended: expired ? ("expired" as const) : ("released" as const) },
    },
    actor: req.actor,
  };
  try {
    await ctx.commit([entry], [{ op: "release", goal: req.goal, scope: req.scope, token: lock.token }]);
    return true;
  } catch (e) {
    if (e instanceof Contention) return false; // someone else released or replaced it first
    throw e;
  }
}

export async function holder(ctx: Context, goal: GoalId, scope: string): Promise<ClaimLock | undefined> {
  return (await ctx.store.claimed(goal)).find((c) => c.body.scope === scope);
}

/**
 * Whether `actor` may checkpoint or land under a claim right now: it must
 * exist, be theirs, and not have expired. Expiry ends authority even while the
 * ref still exists; the actor releases and claims again.
 */
export async function authority(ctx: Context, goal: GoalId, scope: string, actor: Actor, token?: string): Promise<{ lock: ClaimLock } | { reason: string }> {
  const lock = await holder(ctx, goal, scope);
  if (!lock) return { reason: `${goal}/${scope}: no claim to complete` };
  if ((lock.body.queueItem || token !== undefined) && token !== lock.token) return { reason: `${goal}/${scope}: missing or stale claim token` };
  if (lock.body.actor !== actor) return { reason: `${goal}/${scope}: held by ${lock.body.actor} until ${lock.body.expires}` };
  if (past(lock.body.expires, ctx.now())) return { reason: `${goal}/${scope}: claim expired at ${lock.body.expires}; release it and claim again` };
  return { lock };
}
