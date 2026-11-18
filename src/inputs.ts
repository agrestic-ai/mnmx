/**
 * Measures are only as honest as what they read, so every input is attested by
 * something other than the submitting actor: a trusted runner for artifacts
 * (in-toto-shaped), a named person for approvals. Inputs are content-addressed,
 * and bound to the exact state they describe, so a verdict can be re-run later
 * and an agent cannot hand in its own coverage file.
 */
import { hashOf, short, type Hash } from "./hash.ts";
import type { Actor, Signer, Verify } from "./signing.ts";

export type Attestation = {
  /** What a measure reads it as: "artifact:coverage.changed", "approval:security". */
  name: string;
  /** The candidate state this evidence is about. */
  subject: Hash;
  /** Digest of the payload, included in the signed statement. */
  hash: Hash;
  attestedBy: Actor;
  signature: string;
  content: unknown;
};

const statement = (a: Omit<Attestation, "signature" | "content">) =>
  JSON.stringify({ name: a.name, subject: a.subject, hash: a.hash, attestedBy: a.attestedBy });

/** Address of a signed evidence envelope. The statement commits to its payload. */
export function attestationId(a: Attestation): Hash {
  return `attestation-v1-${hashOf(a)}`;
}

/** Produced by the runner or person who did the expensive or human work. */
export function attest(signer: Signer, input: { name: string; subject: Hash; content: unknown }): Attestation {
  const hash = hashOf(input.content);
  const unsigned = { name: input.name, subject: input.subject, hash, attestedBy: signer.id };
  return { ...unsigned, signature: signer.sign(statement(unsigned)), content: input.content };
}

export type InputProblem = { name: string; reason: string };

/**
 * The inputs a submit may read, after the engine has thrown out what it cannot
 * trust. Missing or rejected inputs make their measures `unknown`, never pass.
 */
export class Inputs {
  readonly #byName = new Map<string, Attestation>();
  readonly rejected: InputProblem[] = [];

  constructor(
    attestations: Attestation[],
    trust: { subject: Hash; actor: Actor; onBehalfOf: Actor; verify: Verify },
  ) {
    for (const a of attestations) {
      const reason = distrust(a, trust);
      if (reason) this.rejected.push({ name: a.name, reason });
      else this.#byName.set(a.name, a);
    }
  }

  get(name: string): Attestation | undefined {
    return this.#byName.get(name);
  }

  /** Why a named input is unavailable, for the verdict's reason. */
  missing(name: string): string {
    const r = this.rejected.find((p) => p.name === name);
    return r ? `input ${name} rejected: ${r.reason}` : `no attested input ${name}`;
  }

  /** Payload digests of admitted evidence. */
  hashes(): Hash[] {
    return [...this.#byName.values()].map((a) => a.hash).sort();
  }

  /** Signed envelope addresses for new audit records. */
  references(): Hash[] {
    return [...this.#byName.values()].map(attestationId).sort();
  }

  /** The attestations a verdict read, for the store to keep by address. */
  all(): Attestation[] {
    return [...this.#byName.values()];
  }
}

function distrust(a: Attestation, t: { subject: Hash; actor: Actor; onBehalfOf: Actor; verify: Verify }): string | null {
  if (a.attestedBy === t.actor) return "attested by the submitting actor";
  if (a.attestedBy === t.onBehalfOf && !a.name.startsWith("approval:")) return "attested by the accountable person for the submit";
  if (a.subject !== t.subject) return `about ${short(a.subject)}, not this change`;
  if (hashOf(a.content) !== a.hash) return "content does not match its hash";
  if (!t.verify(a.attestedBy, statement(a), a.signature)) return `signature not verified for ${a.attestedBy}`;
  return null;
}
