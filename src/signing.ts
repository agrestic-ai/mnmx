/**
 * Records and attestations are tamper-evident because they are signed by an
 * identity, not by a shared secret. Keys are short-lived and bound to an actor
 * id (Sigstore-style): an agent generates one for a session and holds nothing
 * long-lived. The engine verifies through a key ring the operator trusts.
 */
import { generateKeyPairSync, sign as edSign, verify as edVerify, createPublicKey } from "node:crypto";
import type { KeyObject } from "node:crypto";

export type Actor = string; // "op:ana" | "agent:builder@model/prompt-hash" | "runner:ci"

export interface Signer {
  /** The identity this signer speaks for; every signature is checked against it. */
  readonly id: Actor;
  sign(message: string): string;
}

/** Answers whether `signature` over `message` was made by the key bound to `id`. */
export type Verify = (id: Actor, message: string, signature: string) => boolean;

export const isPerson = (actor: Actor): boolean => actor.startsWith("op:");

/** A fresh ed25519 key bound to an actor. Export the public half to a key ring. */
export function ed25519Signer(id: Actor): { signer: Signer; publicKey: string } {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const signer: Signer = {
    id,
    sign: (message) => edSign(null, Buffer.from(message), privateKey).toString("base64"),
  };
  return { signer, publicKey: publicKey.export({ type: "spki", format: "pem" }).toString() };
}

/** The set of public keys the engine trusts, by actor id. */
export class KeyRing {
  readonly #keys = new Map<Actor, KeyObject[]>();

  add(id: Actor, publicKeyPem: string): this {
    const list = this.#keys.get(id) ?? [];
    list.push(createPublicKey(publicKeyPem));
    this.#keys.set(id, list);
    return this;
  }

  /** Trust a signer directly; convenient when engine and actors share a process. */
  trust(id: Actor, publicKeyPem: string): this {
    return this.add(id, publicKeyPem);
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
 * Every record names the accountable person. A person acts for themself; an
 * agent must say who it acts on behalf of, and that must be a person.
 */
export function accountable(actor: Actor, onBehalfOf?: Actor): Actor {
  if (isPerson(actor)) return onBehalfOf ?? actor;
  if (!onBehalfOf) throw new Error(`${actor} must act on behalf of a named person`);
  if (!isPerson(onBehalfOf)) throw new Error(`${onBehalfOf} is not a person; an agent acts on behalf of one`);
  return onBehalfOf;
}
