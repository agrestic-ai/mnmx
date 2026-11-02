/**
 * Everything the engine keeps is content-addressed: inputs, records, resolved
 * obligations. One canonical encoding and one digest make every hash in the
 * system comparable, and let any verdict be re-run later against the same bytes.
 */
import { createHash } from "node:crypto";

export type Hash = string;

/** Deterministic JSON: sorted keys, no undefined, functions by their source. */
export function canonical(value: unknown): string {
  return JSON.stringify(normalize(value));
}

function normalize(value: unknown): unknown {
  if (value === undefined) return null;
  if (typeof value === "function") return value.toString();
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(normalize);
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value as object).sort()) {
    const v = (value as Record<string, unknown>)[key];
    if (v !== undefined) out[key] = normalize(v);
  }
  return out;
}

export function sha256(text: string): Hash {
  return createHash("sha256").update(text).digest("hex");
}

export function hashOf(value: unknown): Hash {
  return sha256(canonical(value));
}

/** A readable prefix for ids derived from hashes. */
export function short(hash: Hash): string {
  return hash.slice(0, 12);
}
