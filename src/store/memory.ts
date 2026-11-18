/**
 * An in-memory store with the same guarantees as the git one: a write checks
 * every comparison and then applies every update, with no await in between,
 * so concurrent writers from one tip have exactly one winner. A workspace
 * state is a set of files and a change is a patch to them, so tests read like
 * the real thing.
 */
import { hashOf, short, type Hash } from "../hash.ts";
import type { GoalId } from "../goal.ts";
import { attestationId, type Attestation } from "../inputs.ts";
import { recordHash, type Record } from "../record.ts";
import { Contention, MergeConflict, oneAppendPerChain, type ClaimBody, type ClaimLock, type Store, type Write } from "./store.ts";

export type Files = { [path: string]: string };
/** `null` deletes a file. */
export type Patch = { files: { [path: string]: string | null } };

type Workspace = { head: Hash | null; states: Map<Hash, Files> };

export class MemoryStore implements Store<Patch> {
  readonly #chains = new Map<GoalId, Record[]>();
  readonly #inputs = new Map<Hash, string>();
  readonly #claims = new Map<string, ClaimLock>();
  readonly #workspaces = new Map<string, Workspace>();

  /** Give a workspace an initial state. Returns its hash. */
  seed(workspace: string, files: Files): Hash {
    const ws = this.#workspace(workspace);
    const hash = hashOf(files);
    ws.states.set(hash, files);
    ws.head = hash;
    return hash;
  }

  /** Read a state back, for assertions. */
  files(workspace: string, state: Hash): Files | undefined {
    return this.#workspaces.get(workspace)?.states.get(state);
  }

  // ---- reads

  async recordHead(goal: GoalId): Promise<Hash | null> {
    return this.#tip(goal);
  }

  async records(goal: GoalId, after?: Hash): Promise<Record[]> {
    const chain = this.#chains.get(goal) ?? [];
    if (after !== undefined) {
      for (let i = chain.length - 1; i >= 0; i--) if (recordHash(chain[i]!) === after) return chain.slice(i + 1);
    }
    return [...chain];
  }

  async input(hash: Hash): Promise<Attestation | null> {
    const snapshot = this.#inputs.get(hash);
    return snapshot === undefined ? null : JSON.parse(snapshot) as Attestation;
  }

  async claimed(goal: GoalId): Promise<ClaimLock[]> {
    return [...this.#claims.entries()].filter(([k]) => k.startsWith(`${goal}/`)).map(([, v]) => v);
  }

  async head(workspace: string): Promise<Hash | null> {
    return this.#workspace(workspace).head;
  }

  async candidate(workspace: string, head: Hash | null, base: Hash, change: Patch): Promise<Hash> {
    const ws = this.#workspace(workspace);
    const baseFiles = ws.states.get(base);
    if (!baseFiles) throw new Error(`unknown base ${base}`);
    const headFiles = head === null ? {} : ws.states.get(head);
    if (!headFiles) throw new Error(`unknown head ${head}`);

    // Carry the patch onto the real head: a file touched by both since base conflicts.
    for (const path of Object.keys(change.files)) {
      if (head !== base && headFiles[path] !== baseFiles[path]) {
        throw new MergeConflict(`${path} changed on ${workspace} since ${short(base)}`);
      }
    }
    const next: Files = { ...headFiles };
    for (const [path, content] of Object.entries(change.files)) {
      if (content === null) delete next[path];
      else next[path] = content;
    }
    const hash = hashOf(next);
    ws.states.set(hash, next);
    return hash;
  }

  // ---- writes

  async prepareClaim(_goal: GoalId, _scope: string, body: ClaimBody): Promise<ClaimLock> {
    return { body, token: hashOf(body) };
  }

  async claim(goal: GoalId, scope: string, body: ClaimBody): Promise<ClaimLock | null> {
    const key = `${goal}/${scope}`;
    if (this.#claims.has(key)) return null;
    const lock = { body, token: hashOf(body) };
    this.#claims.set(key, lock);
    return lock;
  }

  async write(writes: Write[]): Promise<void> {
    oneAppendPerChain(writes);
    const inputs = new Map<Hash, string>();
    // Check everything, then change everything: no await between, so nothing interleaves.
    for (const w of writes) {
      if (w.op === "append") {
        const tip = this.#tip(w.goal);
        if (w.record.prev !== tip) throw new Contention(`record chain for ${w.goal} moved: expected ${w.record.prev}, at ${tip}`);
        for (const a of w.inputs ?? []) inputs.set(attestationId(a), JSON.stringify(a));
      } else if (w.op === "land") {
        const ws = this.#workspace(w.workspace);
        if (ws.head !== w.expectHead) throw new Contention(`${w.workspace} moved: expected ${w.expectHead}, at ${ws.head}`);
        if (!ws.states.has(w.candidate)) throw new Error(`unknown candidate ${w.candidate}`);
      } else if (w.op === "claim") {
        const record = writes.find((entry) => entry.op === "append" && entry.goal === w.goal);
        if (!record || record.op !== "append" || record.record.kind !== "claim") throw new Error("claim creation requires its signed claim record");
        if (this.#claims.has(`${w.goal}/${w.scope}`)) throw new Contention(`claim ${w.goal}/${w.scope} is already held`);
      } else if (this.#claims.get(`${w.goal}/${w.scope}`)?.token !== w.token) {
        throw new Contention(`claim ${w.goal}/${w.scope} is not held with that token`);
      }
    }
    for (const w of writes) {
      if (w.op === "append") {
        const chain = this.#chains.get(w.goal) ?? [];
        chain.push(w.record);
        this.#chains.set(w.goal, chain);
      } else if (w.op === "land") this.#workspace(w.workspace).head = w.candidate;
      else if (w.op === "claim") {
        this.#claims.set(`${w.goal}/${w.scope}`, w.lock);
      } else if (w.op === "release") this.#claims.delete(`${w.goal}/${w.scope}`);
    }
    for (const [id, snapshot] of inputs) this.#inputs.set(id, snapshot);
  }

  #tip(goal: GoalId): Hash | null {
    const last = this.#chains.get(goal)?.at(-1);
    return last ? recordHash(last) : null;
  }

  #workspace(name: string): Workspace {
    let ws = this.#workspaces.get(name);
    if (!ws) {
      ws = { head: null, states: new Map() };
      this.#workspaces.set(name, ws);
    }
    return ws;
  }
}
