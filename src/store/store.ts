/**
 * Git is the only source of truth; a store is how the engine reaches it. Each
 * goal's records live on their own ref, claims are refs that exist or don't,
 * and landing is a compare-and-swap ref update. Every write here is one of
 * those three, so a database can only ever be an index rebuilt from the store.
 */
import type { Hash } from "../hash.ts";
import type { GoalId } from "../goal.ts";
import type { Record } from "../record.ts";

export type ClaimBody = {
  goal: GoalId;
  scope: string;
  actor: string;
  onBehalfOf: string;
  expires: string;
  /** Hash of the claim record, once written. */
  record?: Hash;
};

export type ClaimLock = { body: ClaimBody; token: string };

export interface Store<Change = unknown> {
  /** Hash of the latest record on a goal's chain, or null for an empty chain. */
  recordHead(goal: GoalId): Promise<Hash | null>;
  /** Append iff `record.prev` is the current head. Returns the record's hash. */
  append(goal: GoalId, record: Record): Promise<Hash>;
  /** The whole chain, oldest first. */
  records(goal: GoalId): Promise<Record[]>;

  /** Create the claim ref; null when someone already holds it. */
  claim(goal: GoalId, scope: string, body: ClaimBody): Promise<ClaimLock | null>;
  claimed(goal: GoalId): Promise<ClaimLock[]>;
  /** Delete the claim ref iff it still carries `token`. */
  release(goal: GoalId, scope: string, token: string): Promise<boolean>;

  head(workspace: string): Promise<Hash | null>;
  /** The state `change` (made on `base`) produces when landed on `head`. */
  candidate(workspace: string, head: Hash | null, base: Hash, change: Change): Promise<Hash>;
  /** Move the workspace to `candidate` iff it is still at `expectHead`. */
  land(workspace: string, candidate: Hash, expectHead: Hash | null): Promise<boolean>;
}

export class Contention extends Error {
  override name = "Contention";
}

/** A change cannot be carried onto the head it would land on. */
export class MergeConflict extends Error {
  override name = "MergeConflict";
}
