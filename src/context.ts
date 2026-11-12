/**
 * What every operation needs: the goals in force, the store, the engine's own
 * identity, whom to trust, the clock, verified reads, and the one way to write.
 */
import type { History } from "./history.ts";
import type { Hash } from "./hash.ts";
import type { GoalId } from "./goal.ts";
import type { GoalGraph } from "./graph.ts";
import type { Attestation } from "./inputs.ts";
import type { Record, Unsigned } from "./record.ts";
import type { Resolution } from "./resolve.ts";
import type { Signer, Trust } from "./signing.ts";
import type { Store, Write } from "./store/store.ts";

/** A record as an operation states it; the engine adds prev, at, engine and the lock. */
type Body<T> = T extends unknown ? Omit<T, "prev" | "at" | "lock" | "engine"> & { lock?: Hash } : never;
export type RecordBody = Body<Unsigned>;

/** One record to append, who signs it, and the inputs it read. */
export type Entry = { body: RecordBody; actor: Signer; inputs?: Attestation[] };

export type Context<Change = unknown> = {
  graph: GoalGraph;
  store: Store<Change>;
  signer: Signer;
  trust: Trust;
  now: () => Date;
  resolve(goal: GoalId): Resolution;
  /** A goal's chain, every link and signature verified. */
  records(goal: GoalId): Promise<Record[]>;
  /** Current-state indexes refreshed from verified chain extensions. */
  history(goal: GoalId): Promise<History>;
  /** A goal's chain plus those of every workspace it governs, where its bound was measured. */
  recordsFor(goal: GoalId): Promise<Record[]>;
  /** Sign, co-sign and append one record; retries if the chain moves. */
  record(entry: Entry): Promise<Record>;
  /**
   * Several records and store writes as one transaction: all land or none.
   * Explicit expected heads bind a decision to the histories it read. With
   * those heads or a land among the writes, contention returns to the caller
   * to retry its decision; otherwise an append may retry from new tips.
   */
  commit(entries: Entry[], writes?: Write[], expectedHeads?: Map<GoalId, Hash | null>): Promise<Record[]>;
};

const HOUR = 3_600_000;

export const hours = (n: number, from: Date): string => new Date(from.getTime() + n * HOUR).toISOString();

/** Hours from one time to a later one. */
export const hoursBetween = (from: string, to: string | Date): number => (new Date(to).getTime() - new Date(from).getTime()) / HOUR;

/** Whether a time (an expiry, a review) has come. */
export const past = (at: string, now: Date): boolean => new Date(at) <= now;
