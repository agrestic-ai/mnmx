/**
 * Git is the only source of truth; a store is how the engine reaches it. Each
 * goal's records live on their own ref, claims are refs that exist or don't,
 * a workspace is a ref that moves, and attested inputs are kept by their hash.
 * Every mutation is one `write`: a set of compare-and-swap updates that all
 * apply or none do, so landing a change and recording it are one step, and a
 * database can only ever be an index rebuilt from the store.
 */
import type { Hash } from "../hash.ts";
import type { GoalId } from "../goal.ts";
import type { Attestation } from "../inputs.ts";
import type { Record } from "../record.ts";

export type ClaimBody = {
  goal: GoalId;
  scope: string;
  actor: string;
  onBehalfOf: string;
  expires: string;
  /** Hash of the claim record, once written. */
  record?: Hash;
  /** Unique acquisition identity, including when an actor immediately reclaims. */
  nonce?: string;
  /** Permanent item ID from the project queue. */
  queueItem?: string;
  worker?: string;
};

export type ClaimLock = { body: ClaimBody; token: string };

export type Write =
  /** Append iff `record.prev` is the chain's current tip; keep the inputs it read. */
  | { op: "append"; goal: GoalId; record: Record; inputs?: Attestation[] }
  /** Move the workspace to `candidate` iff it is still at `expectHead`. */
  | { op: "land"; workspace: string; candidate: Hash; expectHead: Hash | null }
  /** Create a claim alongside its signed claim record, iff absent. */
  | { op: "claim"; goal: GoalId; scope: string; lock: ClaimLock }
  /** Require the claim to remain held without changing it. */
  | { op: "verify-claim"; goal: GoalId; scope: string; token: string }
  /** Delete the claim ref iff it still carries `token`. */
  | { op: "release"; goal: GoalId; scope: string; token: string };

export interface Store<Change = unknown> {
  /** Hash of the latest record on a goal's chain, or null for an empty chain. */
  recordHead(goal: GoalId): Promise<Hash | null>;
  /**
   * The chain oldest first, or only the records after `after`, so a reader pays
   * for what is new. When `after` is not on the chain, the whole chain: it does
   * not extend what the reader believed, and verification says so. Unverified:
   * the engine verifies what it reads.
   */
  records(goal: GoalId, after?: Hash): Promise<Record[]>;
  /** Resolve a signed attestation address or a legacy payload hash. */
  input(hash: Hash): Promise<Attestation | null>;

  /** Prepare a lock token without acquiring the claim or moving any ref. */
  prepareClaim(goal: GoalId, scope: string, body: ClaimBody): Promise<ClaimLock>;
  /** Create the claim ref; null when someone already holds it. */
  claim(goal: GoalId, scope: string, body: ClaimBody): Promise<ClaimLock | null>;
  claimed(goal: GoalId): Promise<ClaimLock[]>;

  head(workspace: string): Promise<Hash | null>;
  /** The state `change` (made on `base`) produces when landed on `head`. */
  candidate(workspace: string, head: Hash | null, base: Hash, change: Change): Promise<Hash>;

  /**
   * Apply every write or none. Each comparison is checked before anything
   * moves; the first that fails is a `Contention` and the store is unchanged.
   * One append per chain per write: a second would have to extend the first.
   */
  write(writes: Write[]): Promise<void>;
}

export class Contention extends Error {
  override name = "Contention";
}

/** A change cannot be carried onto the head it would land on. */
export class MergeConflict extends Error {
  override name = "MergeConflict";
}

/** The same chain twice in one write. */
export function oneAppendPerChain(writes: Write[]): void {
  const seen = new Set<GoalId>();
  for (const w of writes) {
    if (w.op !== "append") continue;
    if (seen.has(w.goal)) throw new Error(`one append per chain per write: ${w.goal} appears twice`);
    seen.add(w.goal);
  }
}
