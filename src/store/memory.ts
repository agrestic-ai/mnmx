/**
 * An in-memory store with the same guarantees as the git one: chains append by
 * compare-and-swap, claims are first-wins, lands move a head only from the
 * state they were checked against. A workspace state is a set of files, and a
 * change is a patch to them, so tests read like the real thing.
 */
import { hashOf, type Hash } from "../hash.ts";
import type { GoalId } from "../goal.ts";
import { recordHash, type Record } from "../record.ts";
import { Contention, MergeConflict, type ClaimBody, type ClaimLock, type Store } from "./store.ts";

export type Files = { [path: string]: string };
/** `null` deletes a file. */
export type Patch = { files: { [path: string]: string | null } };

type Workspace = { head: Hash | null; states: Map<Hash, Files> };

export class MemoryStore implements Store<Patch> {
  readonly #chains = new Map<GoalId, Record[]>();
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

  // ---- records

  async recordHead(goal: GoalId): Promise<Hash | null> {
    const chain = this.#chains.get(goal);
    const last = chain?.at(-1);
    return last ? recordHash(last) : null;
  }

  async append(goal: GoalId, record: Record): Promise<Hash> {
    const head = await this.recordHead(goal);
    if (record.prev !== head) throw new Contention(`record chain for ${goal} moved: expected ${record.prev}, at ${head}`);
    const chain = this.#chains.get(goal) ?? [];
    chain.push(record);
    this.#chains.set(goal, chain);
    return recordHash(record);
  }

  async records(goal: GoalId): Promise<Record[]> {
    return [...(this.#chains.get(goal) ?? [])];
  }

  // ---- claims

  async claim(goal: GoalId, scope: string, body: ClaimBody): Promise<ClaimLock | null> {
    const key = `${goal}/${scope}`;
    if (this.#claims.has(key)) return null;
    const lock = { body, token: hashOf(body) };
    this.#claims.set(key, lock);
    return lock;
  }

  async claimed(goal: GoalId): Promise<ClaimLock[]> {
    return [...this.#claims.entries()].filter(([k]) => k.startsWith(`${goal}/`)).map(([, v]) => v);
  }

  async release(goal: GoalId, scope: string, token: string): Promise<boolean> {
    const key = `${goal}/${scope}`;
    if (this.#claims.get(key)?.token !== token) return false;
    this.#claims.delete(key);
    return true;
  }

  // ---- workspace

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
        throw new MergeConflict(`${path} changed on ${workspace} since ${base.slice(0, 12)}`);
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

  async land(workspace: string, candidate: Hash, expectHead: Hash | null): Promise<boolean> {
    const ws = this.#workspace(workspace);
    if (ws.head !== expectHead) return false;
    if (!ws.states.has(candidate)) throw new Error(`unknown candidate ${candidate}`);
    ws.head = candidate;
    return true;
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
