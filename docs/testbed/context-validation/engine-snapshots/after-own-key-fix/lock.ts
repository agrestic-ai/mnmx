import { resolveContext } from "./goal-context.ts";
/**
 * `agrestic.lock` pins what every workspace goal was resolved to. A change in
 * the lock is a change in what a verdict means, which is why lands record the
 * lock they were checked against and go stale when it moves.
 */
import { readFile, writeFile } from "node:fs/promises";
import type { GoalId } from "./goal.ts";
import type { GoalGraph } from "./graph.ts";
import { resolve, serializeObligation, type Resolution, type SerializedObligation } from "./resolve.ts";
import type { Hash } from "./hash.ts";

export const LOCKFILE = "agrestic.lock";

export type Lockfile = {
  version: 1;
  goals: Record<GoalId, { contextHash?: Hash; lock: Hash; chain: GoalId[]; obligations: SerializedObligation[] }>;
};

/** Resolve every workspace goal (or the ids given) into a lockfile. */
export function lockfile(graph: GoalGraph, ids?: GoalId[]): Lockfile {
  const targets = ids ?? graph.workspaces().map((g) => g.id);
  const goals: Lockfile["goals"] = {};
  for (const id of targets.sort()) {
    const context = resolveContext(graph, id);
    Object.defineProperty(goals, id, { value: { ...entry(resolve(graph, id)), ...(context ? { contextHash: context.hash } : {}) }, enumerable: true });
  }
  return { version: 1, goals };
}

export function entry(r: Resolution): Lockfile["goals"][GoalId] {
  return { lock: r.lock, chain: r.chain, obligations: r.obligations.map(serializeObligation) };
}

/** Goals whose meaning changed between two lockfiles: adopt or re-check them. */
export function changed(previous: Lockfile, current: Lockfile): GoalId[] {
  const ids = new Set([...Object.keys(previous.goals), ...Object.keys(current.goals)]);
  return [...ids].filter((id) => previous.goals[id]?.lock !== current.goals[id]?.lock).sort();
}

export async function readLockfile(path = LOCKFILE): Promise<Lockfile | null> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as Lockfile;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

export async function writeLockfile(lock: Lockfile, path = LOCKFILE): Promise<void> {
  await writeFile(path, JSON.stringify(lock, null, 2) + "\n");
}
