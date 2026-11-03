/**
 * One record type serves as certificate, audit log, rationale store and time
 * series. Each goal's records form a chain (`prev`), signed by the actor and
 * co-signed by the engine that appended it. Retrying a request id returns the
 * record it made.
 */
import { hashOf, type Hash } from "./hash.ts";
import type { Criteria, GoalId, Review } from "./goal.ts";
import type { Result } from "./measure.ts";
import type { Actor, Signer, Verify } from "./signing.ts";

export type RecordKind = "claim" | "checkpoint" | "land" | "reject" | "override" | "observe" | "judgment";

export type Override = {
  /** Exactly the hold goals bypassed. */
  holds: GoalId[];
  reason: string;
  /** ISO time; 72 hours by default. Past it, only repairs land. */
  expires: string;
  /** The achieve-goal created to restore compliance. */
  repair: GoalId;
};

export type Expectation = {
  /** What should become true because of this land. */
  outcome: string;
  /** ISO time by which it should be observable. */
  observableBy: string;
};

export type Claim = {
  scope: string;
  estimate: string;
  /** The observation this work expects to change. */
  expects: string;
  expires: string;
  branch?: string;
  /** On the checkpoint that gave the claim back: whether its holder released it or it had expired. */
  ended?: "released" | "expired";
};

export type Judgment = {
  /** "<judge-id>@<definition-rev>" for a reusable judge, or an operator's actor id. */
  judge: string;
  /** The landed head being judged. */
  subject: Hash;
  score: number;
  /**
   * What was judged against, as it stood: the goal's statement, acceptance
   * entries and criteria. A later edit to the goal never relabels this score.
   */
  against: { statement: string; acceptance: { [entry: string]: string }; criteria: Criteria };
  /** The record this judgment corroborates or disputes, when it is a human's. */
  of?: Hash;
};

export type Record = {
  /** Previous record for this goal: the chain is the ledger. Null starts it. */
  prev: Hash | null;
  kind: RecordKind;
  /** A retry returns the same record. */
  requestId: string;
  goal: GoalId;
  /** Workspace state after a land, or the state measured by an observe. */
  head?: Hash;
  /** Resolved obligations it was checked against. */
  lock: Hash;
  actor: Actor;
  /** The accountable person; required for every agent, and known to the trust ring. */
  onBehalfOf: Actor;
  /** The engine that appended and co-signed it; also in the trust ring. */
  engine: Actor;
  /** The goals this is for: rationale as links. */
  serves: GoalId[];
  /** The reason; for consequential changes, the tradeoff. */
  why: string;
  /** Attested inputs read, by content hash; the store keeps their contents. */
  inputs: Hash[];
  /** Every measure: pass, fail or unknown, with value and bound. */
  results: Result[];
  /** On a reject: every block as it was reported, including those no measure produced (a conflict, a freeze, a claim). */
  reasons?: string[];
  at: string;
  override?: Override;
  expect?: Expectation;
  review?: Review;
  claim?: Claim;
  /** The claim scope a land completed. */
  scope?: string;
  judgment?: Judgment;
  signature: string;
  /** The engine's co-signature. */
  cosign: string;
};

export type Unsigned = Omit<Record, "signature" | "cosign">;

/** A record's identity is the hash of what it says, not of who signed it. */
export function recordHash(record: Unsigned | Record): Hash {
  const { signature: _s, cosign: _c, ...body } = record as Record;
  return hashOf(body);
}

export function sign(unsigned: Unsigned, actor: Signer, engine: Signer): Record {
  if (actor.id !== unsigned.actor) throw new Error(`signer ${actor.id} cannot sign for ${unsigned.actor}`);
  if (engine.id !== unsigned.engine) throw new Error(`engine ${engine.id} cannot co-sign for ${unsigned.engine}`);
  const hash = recordHash(unsigned);
  return { ...unsigned, signature: actor.sign(hash), cosign: engine.sign(hash) };
}

/** Both signatures, each against the key bound to the identity the record names. */
export function verify(record: Record, check: Verify): boolean {
  const hash = recordHash(record);
  return check(record.actor, hash, record.signature) && check(record.engine, hash, record.cosign);
}

/**
 * Walk a chain oldest-first and confirm every link and both signatures on every
 * record. `from` is the tip already verified, when these records extend it.
 */
export function verifyChain(records: Record[], check: Verify, from: Hash | null = null): { ok: true } | { ok: false; at: number; reason: string } {
  let prev = from;
  for (const [i, r] of records.entries()) {
    if (r.prev !== prev) return { ok: false, at: i, reason: `prev ${r.prev} does not link to ${prev}` };
    if (!verify(r, check)) return { ok: false, at: i, reason: `signature not verified for ${r.actor} or ${r.engine}` };
    prev = recordHash(r);
  }
  return { ok: true };
}

export const landed = (r: Record): boolean => r.kind === "land" || r.kind === "override";

/** A record that measured a head: a land, an override or an observe. */
export const measured = (r: Record): boolean => landed(r) || r.kind === "observe";
