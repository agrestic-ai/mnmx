/**
 * Records and attestations are tamper-evident because they are signed by an
 * identity, not by a shared secret. Keys are bound to an actor id, and the
 * operator decides which identities exist by putting their public keys in a
 * key ring: that ring is the only authority on who is a person the engine
 * may hold accountable. An agent generates a key per session and holds
 * nothing long-lived.
 */
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign as edSign, verify as edVerify } from "node:crypto";
import type { KeyObject } from "node:crypto";

export type Actor = string; // "op:ana" | "agent:builder@model/prompt-hash" | "runner:ci"

export interface Signer {
  /** The identity this signer speaks for; every signature is checked against it. */
  readonly id: Actor;
  sign(message: string): string;
}

/** Answers whether `signature` over `message` was made by the key bound to `id`. */
export type Verify = (id: Actor, message: string, signature: string) => boolean;

/** Whom the operator trusts: which identities exist, and whether a signature is theirs. */
export interface Trust {
  knows(id: Actor): boolean;
  verify: Verify;
}

export const isPerson = (actor: Actor): boolean => actor.startsWith("op:");

/**
 * An ed25519 key bound to an actor: a fresh one, or the PEM a harness kept
 * for an identity that outlives a session, such as a runner or an engine.
 * Put the public half in a key ring; keep the private half only where it signs.
 */
export function ed25519Signer(id: Actor, privateKeyPem?: string): { signer: Signer; publicKey: string; privateKey: string } {
  const privateKey = privateKeyPem ? createPrivateKey(privateKeyPem) : generateKeyPairSync("ed25519").privateKey;
  if (privateKey.asymmetricKeyType !== "ed25519") throw new Error(`the key for ${id} is not an ed25519 key`);
  const signer: Signer = {
    id,
    sign: (message) => edSign(null, Buffer.from(message), privateKey).toString("base64"),
  };
  return {
    signer,
    publicKey: createPublicKey(privateKey).export({ type: "spki", format: "pem" }).toString(),
    privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

/** The set of public keys the engine trusts, by actor id. */
export class KeyRing implements Trust {
  readonly #keys = new Map<Actor, KeyObject[]>();

  add(id: Actor, publicKeyPem: string): this {
    const list = this.#keys.get(id) ?? [];
    list.push(createPublicKey(publicKeyPem));
    this.#keys.set(id, list);
    return this;
  }

  knows(id: Actor): boolean {
    return this.#keys.has(id);
  }

  readonly verify: Verify = (id, message, signature) => {
    const keys = this.#keys.get(id);
    if (!keys) return false;
    const sig = Buffer.from(signature, "base64");
    return keys.some((key) => {
      try {
        return edVerify(null, Buffer.from(message), key, sig);
      } catch {
        return false;
      }
    });
  };
}

/**
 * Every record names the accountable person, and that person is one the
 * operator trusts, never a name an agent made up. A person acts for themself;
 * an agent must say which trusted person it acts on behalf of.
 */
export function accountable(actor: Actor, onBehalfOf: Actor | undefined, trust: Trust): Actor {
  const who = onBehalfOf ?? actor;
  if (!isPerson(who)) {
    throw new Error(onBehalfOf ? `${who} is not a person; an agent acts on behalf of one` : `${actor} must act on behalf of a named person`);
  }
  if (!trust.knows(who)) throw new Error(`${who} is not a person the operator trusts; add their key to the ring`);
  return who;
}
