/**
 * Measuring a candidate state against its obligations. Measures are pure: same
 * attested inputs, same result. Every verdict is pass, fail or unknown, and
 * unknown never passes.
 */
import type { Hash } from "./hash.ts";
import { isChoice, isThreshold, measureId, measureKey, type Bound, type GoalId, type MeasureId, type Verdict } from "./goal.ts";
import { attestationId, type Inputs } from "./inputs.ts";
import type { Obligation, Resolution } from "./resolve.ts";

export type Result = {
  /** The goal whose bound is in effect: the one a block is named after. */
  goal: GoalId;
  measure: MeasureId;
  verdict: Verdict;
  value?: number;
  bound: Bound;
  reason?: string;
  /** Address of the attestation read, when there was one. */
  input?: Hash;
};

/** Inputs were admitted for exactly this candidate, so a measure only reads; it never re-checks the subject. */
export function evaluate(o: Obligation, inputs: Inputs): Result {
  const base: Result = { goal: o.boundBy, measure: measureId(o.definition), verdict: "unknown", bound: o.bound };
  const input = inputs.get(o.definition.from);
  if (!input) return { ...base, reason: inputs.missing(o.definition.from) };
  base.input = attestationId(input);

  try {
    switch (o.definition.kind) {
      case "quantity": {
        const value = o.definition.value(input.content);
        if (typeof value !== "number" || Number.isNaN(value)) return { ...base, reason: "measure returned no number" };
        const b = isThreshold(o.bound) ? o.bound : {};
        const low = b.min !== undefined && value < b.min;
        const high = b.max !== undefined && value > b.max;
        const result: Result = { ...base, value, verdict: low || high ? "fail" : "pass" };
        if (low) result.reason = `${value} is below min ${b.min}`;
        if (high) result.reason = `${value} is above max ${b.max}`;
        return result;
      }
      case "check": {
        const choice = isChoice(o.bound) ? o.bound.choice : undefined;
        const out = o.definition.check(input.content, choice);
        const pass = typeof out === "boolean" ? out : out.pass;
        const reason = typeof out === "boolean" ? undefined : out.reason;
        const result: Result = { ...base, verdict: pass ? "pass" : "fail" };
        if (reason) result.reason = reason;
        return result;
      }
      case "approval": {
        // The verified signer decides, never a name in the payload. Anyone else's
        // say-so is not the approver's decision either way, so it is unknown.
        if (!o.definition.by.includes(input.attestedBy)) {
          return { ...base, reason: `${input.attestedBy} cannot approve; needs one of ${o.definition.by.join(", ")}` };
        }
        return { ...base, verdict: "pass" };
      }
    }
  } catch (e) {
    return { ...base, reason: `measure crashed: ${(e as Error).message}` };
  }
}

export function evaluateAll(r: Resolution, inputs: Inputs): Result[] {
  return r.obligations.map((o) => evaluate(o, inputs));
}

/** One verdict for a set: pass only when everything passes. */
export function overall(results: Result[]): Verdict {
  if (results.some((r) => r.verdict === "fail")) return "fail";
  if (results.some((r) => r.verdict === "unknown")) return "unknown";
  return "pass";
}

export const failing = (results: Result[]): Result[] => results.filter((r) => r.verdict !== "pass");

/** A block, named after the goal that imposed it. */
export function explain(r: Result): string {
  const value = r.value !== undefined ? ` (${r.value})` : "";
  return `${r.goal}: ${measureKey(r.measure)} ${r.verdict}${value}${r.reason ? ` — ${r.reason}` : ""}`;
}
