/**
 * One record type serves as certificate, audit log, rationale store and time
 * series. Each goal's records form a chain (`prev`), signed by the actor and
 * co-signed by the engine. Retrying a request id returns the record it made.
 */
import { hashOf, type Hash } from "./hash.ts";
import type { GoalId, Review } from "./goal.ts";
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
};

export type Judgment = {
  /** "<goal>@<rev>" for the goal's judge agent, or an operator's actor id. */
  judge: string;
  /** The landed head being judged. */
  subject: Hash;
  score: number;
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
  /** The accountable person; required for every agent. */
  onBehalfOf: Actor;
  /** The goals this is for: rationale as links. */
  serves: GoalId[];
  /** The reason; for consequential changes, the tradeoff. */
  why: string;
  /** Attested inputs read. */
  inputs: Hash[];
  /** Every measure: pass, fail or unknown, with value and bound. */
  results: Result[];
  at: string;
  override?: Override;
  expect?: Expectation;
  review?: Review;
  claim?: Claim;
  /** The claim scope a land completed. */
  scope?: string;
  judgment?: Judgment;
  signature: string;
  /** The engine's co-signature on everything it landed. */
  cosign?: string;
};

export type Unsigned = Omit<Record, "signature" | "cosign">;

/** A record's identity is the hash of what it says, not of who signed it. */
export function recordHash(record: Unsigned | Record): Hash {
  const { signature: _s, cosign: _c, ...body } = record as Record;
  return hashOf(body);
}

export function sign(unsigned: Unsigned, actor: Signer, engine?: Signer): Record {
  if (actor.id !== unsigned.actor) throw new Error(`signer ${actor.id} cannot sign for ${unsigned.actor}`);
  const hash = recordHash(unsigned);
  const record: Record = { ...unsigned, signature: actor.sign(hash) };
  if (engine) record.cosign = engine.sign(hash);
  return record;
}

export function verify(record: Record, check: Verify, engine?: Actor): boolean {
  const hash = recordHash(record);
  if (!check(record.actor, hash, record.signature)) return false;
  if (engine) return record.cosign !== undefined && check(engine, hash, record.cosign);
  return true;
}

/** Walk a chain oldest-first and confirm every link. */
export function verifyChain(records: Record[], check: Verify, engine?: Actor): { ok: true } | { ok: false; at: number; reason: string } {
  let prev: Hash | null = null;
  for (const [i, r] of records.entries()) {
    if (r.prev !== prev) return { ok: false, at: i, reason: `prev ${r.prev} does not link to ${prev}` };
    if (!verify(r, check, engine)) return { ok: false, at: i, reason: "signature not verified" };
    prev = recordHash(r);
  }
  return { ok: true };
}

export const landed = (r: Record): boolean => r.kind === "land" || r.kind === "override";
