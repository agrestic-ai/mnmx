import { validContextSnapshot, type ResolvedGoalContext } from "./goal-context.ts";
/**
 * One record type serves as certificate, audit log, rationale store and time
 * series. Each goal's records form a chain (`prev`), signed by the actor and
 * co-signed by the engine that appended it. Retrying a request id returns the
 * record it made.
 */
import { hashOf, type Hash } from "./hash.ts";
import type { DependencyStatus } from "./dependencies.ts";
import type { Criteria, GoalId, Review } from "./goal.ts";
import { refSafe } from "./goal.ts";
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
  worker?: string;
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

type RecordBase = {
  job?: { [key:string]: string };
  criteria?: string[];
  criterionStatements?: { [id:string]:string };
  context?: ResolvedGoalContext;
  /** Previous record for this goal: the chain is the ledger. Null starts it. */
  prev: Hash | null;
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
  /** Addresses of signed attestations; older records contain payload hashes. */
  inputs: Hash[];
  /** Every measure: pass, fail or unknown, with value and bound. */
  results: Result[];
  /** On a reject: every block as it was reported, including those no measure produced (a conflict, a freeze, a claim). */
  reasons?: string[];
  /** Prerequisite states evaluated for a claim or submission, under its policy snapshot. */
  dependencies?: DependencyStatus[];
  at: string;
  override?: Override;
  expect?: Expectation;
  review?: Review;
  claim?: Claim;
  /** Stable queue item on acquisition, checkpoint and successful completion. */
  queueItem?: string;
  /** Acquisition identity on a submission made with a claim token. */
  claimToken?: string;
  /** The claim scope a land completed. */
  scope?: string;
  judgment?: Judgment;
  signature: string;
  /** The engine's co-signature. */
  cosign: string;
};

/** Kind-specific payloads are required without changing the signed wire format. */
export type Record = RecordBase & (
  | { kind: "claim"; claim: Claim }
  | { kind: "checkpoint"; claim: Claim }
  | { kind: "land"; head: Hash }
  | { kind: "observe"; head: Hash }
  | { kind: "override"; head: Hash; override: Override }
  | { kind: "reject" }
  | { kind: "judgment"; judgment: Judgment }
);

type WithoutSignatures<T> = T extends unknown ? Omit<T, "signature" | "cosign"> : never;
export type Unsigned = WithoutSignatures<Record>;

type ObjectValue = { [key: string]: unknown };
const object = (value: unknown): value is ObjectValue => value !== null && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");
const fields = (value: ObjectValue, names: string[]): boolean => names.every((name) => typeof value[name] === "string");

/** Validate untrusted persisted data before it can become ledger authority. */
export function assertRecord(value: unknown): asserts value is Record {
  const fail = (): never => { throw new Error("invalid record shape"); };
  if (!object(value)) fail();
  const r = value as ObjectValue;
  if (!(r.prev === null || typeof r.prev === "string") ||
      !fields(r, ["requestId", "goal", "lock", "actor", "onBehalfOf", "engine", "why", "at", "signature", "cosign"]) ||
      !Number.isFinite(Date.parse(r.at as string)) || !strings(r.serves) || !strings(r.inputs) || !Array.isArray(r.results)) fail();
  for (const item of r.results as unknown[]) {
    if (!object(item)) fail();
    const result = item as ObjectValue;
    if (!object(result) || !fields(result, ["goal", "verdict"]) || !["pass", "fail", "unknown"].includes(result.verdict as string) ||
        !object(result.measure) || !fields(result.measure, ["from"]) || typeof result.measure.version !== "number" ||
        !Number.isFinite(result.measure.version) || !object(result.bound)) fail();
    if ((result.value !== undefined && typeof result.value !== "number") ||
        (result.reason !== undefined && typeof result.reason !== "string") ||
        (result.input !== undefined && typeof result.input !== "string") ||
        ((result.measure as ObjectValue).unit !== undefined && typeof (result.measure as ObjectValue).unit !== "string")) fail();
  }
  for (const name of ["head", "scope", "queueItem", "claimToken"]) if (r[name] !== undefined && typeof r[name] !== "string") fail();
  if (r.job !== undefined || r.criteria !== undefined) {
    if (!object(r.job) || Object.values(r.job).some(v => typeof v !== "string") || !strings(r.criteria)) fail();
  }
  if (r.criterionStatements !== undefined && (!object(r.criterionStatements) || !strings(r.criteria) ||
      Object.keys(r.criterionStatements).length !== r.criteria.length ||
      r.criteria.some(id => !Object.hasOwn(r.criterionStatements as object,id) || typeof (r.criterionStatements as ObjectValue)[id] !== "string"))) fail();
  if (r.reasons !== undefined && !strings(r.reasons)) fail();
  if (r.context !== undefined && (!validContextSnapshot(r.context) || r.context.goal !== r.goal)) fail();
  if (r.dependencies !== undefined) {
    if (!Array.isArray(r.dependencies)) fail();
    const seen = new Set<string>();
    for (const dependency of r.dependencies as unknown[]) {
      if (!object(dependency) || !fields(dependency, ["goal", "state"]) ||
          !(dependency.goal as string).trim() || seen.has(dependency.goal as string) ||
          !["active", "waiting", "blocked", "finished", "stopped"].includes(dependency.state as string)) fail();
      seen.add((dependency as ObjectValue).goal as string);
      try { refSafe("prerequisite", (dependency as ObjectValue).goal as string); } catch { fail(); }
    }
  }
  if (r.claim !== undefined && (!object(r.claim) || !fields(r.claim, ["scope", "estimate", "expects", "expires"]) ||
      (r.claim.worker !== undefined && typeof r.claim.worker !== "string") ||
      (r.claim.branch !== undefined && typeof r.claim.branch !== "string") ||
      (r.claim.ended !== undefined && r.claim.ended !== "released" && r.claim.ended !== "expired"))) fail();
  if (r.override !== undefined && (!object(r.override) || !strings(r.override.holds) || !fields(r.override, ["reason", "expires", "repair"]))) fail();
  if (r.expect !== undefined && (!object(r.expect) || !fields(r.expect, ["outcome", "observableBy"]))) fail();
  if (r.review !== undefined && (!object(r.review) || !["at", "on", "evidence"].some((name) => typeof (r.review as ObjectValue)[name] === "string"))) fail();
  if (r.judgment !== undefined) {
    const j = r.judgment;
    if (!object(j) || !fields(j, ["judge", "subject"]) || typeof j.score !== "number" || !Number.isFinite(j.score) ||
        (j.of !== undefined && typeof j.of !== "string") || !object(j.against) || !fields(j.against, ["statement"]) ||
        !object(j.against.acceptance) || !Object.values(j.against.acceptance).every((v) => typeof v === "string") ||
        !object(j.against.criteria) || !fields(j.against.criteria, ["prompt"]) || !object(j.against.criteria.scale) ||
        !Object.values(j.against.criteria.scale).every((v) => typeof v === "string")) fail();
  }
  switch (r.kind) {
    case "claim": case "checkpoint": if (!r.claim) fail(); break;
    case "land": case "observe": if (typeof r.head !== "string") fail(); break;
    case "override": if (typeof r.head !== "string" || !r.override) fail(); break;
    case "reject": break;
    case "judgment": if (!r.judgment) fail(); break;
    default: fail();
  }
}

/** Detach from caller-owned data and recursively freeze the signed snapshot. */
export function immutableRecord(record: Record): Record {
  assertRecord(record);
  const clone = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(clone);
    if (!object(value)) return value;
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, clone(child)]));
  };
  const copy = clone(record) as Record;
  const freeze = (value: unknown): void => {
    if (value === null || typeof value !== "object" || Object.isFrozen(value)) return;
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  };
  freeze(copy);
  return copy;
}

/** A record's identity is the hash of what it says, not of who signed it. */
export function recordHash(record: Unsigned | Record): Hash {
  const { signature: _s, cosign: _c, ...body } = record as Record;
  return hashOf(body);
}

export function sign(unsigned: Unsigned, actor: Signer, engine: Signer): Record {
  if (actor.id !== unsigned.actor) throw new Error(`signer ${actor.id} cannot sign for ${unsigned.actor}`);
  if (engine.id !== unsigned.engine) throw new Error(`engine ${engine.id} cannot co-sign for ${unsigned.engine}`);
  const hash = recordHash(unsigned);
  return immutableRecord({ ...unsigned, signature: actor.sign(hash), cosign: engine.sign(hash) });
}

/** Both signatures, each against the key bound to the identity the record names. */
export function verify(record: Record, check: Verify): boolean {
  try {
    assertRecord(record);
    const hash = recordHash(record);
    return check(record.actor, hash, record.signature) && check(record.engine, hash, record.cosign);
  } catch {
    return false;
  }
}

/**
 * Walk a chain oldest-first and confirm every link and both signatures on every
 * record. `from` is the tip already verified, when these records extend it.
 */
export function verifyChain(records: Record[], check: Verify, from: Hash | null = null): { ok: true } | { ok: false; at: number; reason: string } {
  let prev = from;
  for (const [i, r] of records.entries()) {
    try { assertRecord(r); } catch { return { ok: false, at: i, reason: "invalid record shape" }; }
    if (r.prev !== prev) return { ok: false, at: i, reason: `prev ${r.prev} does not link to ${prev}` };
    if (!verify(r, check)) return { ok: false, at: i, reason: `signature not verified for ${r.actor} or ${r.engine}` };
    prev = recordHash(r);
  }
  return { ok: true };
}

export const landed = (r: Record): r is Extract<Record, { kind: "land" | "override" }> => r.kind === "land" || r.kind === "override";

/** A record that measured a head: a land, an override or an observe. */
export const measured = (r: Record): boolean => landed(r) || r.kind === "observe";
