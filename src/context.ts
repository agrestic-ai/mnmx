/**
 * What every operation needs: the goals in force, the store, the engine's own
 * identity, whom to trust, the clock, and one way to write a record.
 */
import type { Hash } from "./hash.ts";
import type { GoalId } from "./goal.ts";
import type { GoalGraph } from "./graph.ts";
import type { Record, Unsigned } from "./record.ts";
import type { Resolution } from "./resolve.ts";
import type { Signer, Verify } from "./signing.ts";
import type { Store } from "./store/store.ts";

export type RecordBody = Omit<Unsigned, "prev" | "at" | "lock"> & { lock?: Hash };

export type Context<Change = unknown> = {
  graph: GoalGraph;
  store: Store<Change>;
  signer: Signer;
  verify: Verify;
  now: () => Date;
  resolve(goal: GoalId): Resolution;
  /**
   * A goal's history for measurement: its own chain, plus the chains of the
   * workspaces it governs, where its bound was actually measured.
   */
  recordsFor(goal: GoalId): Promise<Record[]>;
  /** Sign, co-sign and append a record to a goal's chain. */
  record(body: RecordBody, actor: Signer): Promise<{ record: Record; hash: Hash }>;
};

export const hours = (n: number, from: Date): string => new Date(from.getTime() + n * 3_600_000).toISOString();
