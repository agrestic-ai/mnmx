/**
 * Work is planned as a claim, carried out privately, and landed as a submit.
 * A claim is a ref: creating one that exists fails, so the first claimant holds
 * the lock. Checkpoints on the private branch let another run resume the claim
 * without the first conversation; an expired claim is released, rescoped, and
 * nothing from it lands.
 */
import type { Hash } from "./hash.ts";
import type { GoalId } from "./goal.ts";
import type { Record } from "./record.ts";
import { accountable, type Actor, type Signer } from "./signing.ts";
import type { ClaimLock } from "./store/store.ts";
import { hours, type Context } from "./context.ts";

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
  const goal = ctx.graph.get(req.goal, "claim");
  if (goal.state !== "active") throw new Error(`goal "${goal.id}" is ${goal.state}; only active goals take claims`);
  const now = ctx.now();
  const onBehalfOf = accountable(req.actor.id, req.onBehalfOf);
  const expires = hours(req.ttlHours ?? 24, now);

  const lock = await ctx.store.claim(goal.id, req.scope, { goal: goal.id, scope: req.scope, actor: req.actor.id, onBehalfOf, expires });
  if (!lock) {
    const by = (await ctx.store.claimed(goal.id)).find((c) => c.body.scope === req.scope)!;
    return { held: false, by, expired: new Date(by.body.expires) <= now };
  }

  const { record } = await ctx.record(
    {
      kind: "claim",
      requestId: `claim:${goal.id}/${req.scope}@${lock.token}`,
      goal: goal.id,
      actor: req.actor.id,
      onBehalfOf,
      serves: [goal.id],
      why: req.why,
      inputs: [],
      results: [],
      claim: { scope: req.scope, estimate: req.estimate, expects: req.expects, expires, ...(req.branch ? { branch: req.branch } : {}) },
    },
    req.actor,
  );
  return { held: true, lock, record };
}

export type CheckpointRequest = {
  goal: GoalId;
  scope: string;
  actor: Signer;
  onBehalfOf?: Actor;
  /** The private branch state reached. */
  head: Hash;
  why: string;
};

/** Progress another run can resume from. Requires the claim to be held. */
export async function checkpoint(ctx: Context, req: CheckpointRequest): Promise<Record> {
  const lock = await holder(ctx, req.goal, req.scope);
  if (!lock) throw new Error(`no claim on ${req.goal}/${req.scope} to checkpoint`);
  const { record } = await ctx.record(
    {
      kind: "checkpoint",
      requestId: `checkpoint:${req.goal}/${req.scope}@${req.head}`,
      goal: req.goal,
      head: req.head,
      actor: req.actor.id,
      onBehalfOf: accountable(req.actor.id, req.onBehalfOf),
      serves: [req.goal],
      why: req.why,
      inputs: [],
      results: [],
      claim: { scope: req.scope, estimate: "", expects: "", expires: lock.body.expires },
    },
    req.actor,
  );
  return record;
}

export type ReleaseRequest = { goal: GoalId; scope: string; actor: Signer; onBehalfOf?: Actor; why: string };

/**
 * Give a claim back. The holder may release at any time; anyone may release an
 * expired claim. Its checkpoints stay on the chain; nothing from it has landed.
 */
export async function release(ctx: Context, req: ReleaseRequest): Promise<boolean> {
  const lock = await holder(ctx, req.goal, req.scope);
  if (!lock) return false;
  const expired = new Date(lock.body.expires) <= ctx.now();
  if (!expired && lock.body.actor !== req.actor.id) {
    throw new Error(`${req.goal}/${req.scope} is held by ${lock.body.actor} until ${lock.body.expires}`);
  }
  const released = await ctx.store.release(req.goal, req.scope, lock.token);
  if (released) {
    await ctx.record(
      {
        kind: "checkpoint",
        requestId: `release:${req.goal}/${req.scope}@${lock.token}`,
        goal: req.goal,
        actor: req.actor.id,
        onBehalfOf: accountable(req.actor.id, req.onBehalfOf),
        serves: [req.goal],
        why: `${expired ? "expired" : "released"}: ${req.why}`,
        inputs: [],
        results: [],
        claim: { scope: req.scope, estimate: "", expects: "", expires: lock.body.expires },
      },
      req.actor,
    );
  }
  return released;
}

export async function holder(ctx: Context, goal: GoalId, scope: string): Promise<ClaimLock | undefined> {
  return (await ctx.store.claimed(goal)).find((c) => c.body.scope === scope);
}
