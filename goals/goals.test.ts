import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { GoalGraph, lockfile, readLockfile, LOCKFILE } from "@agrestic/engine";
import goals from "./index.ts";
import principles from "./principles.ts";

describe("Agrestic's own goals", () => {
  it("resolve without conflict, and agrestic.lock pins what they resolve to", async () => {
    const committed = await readLockfile(join(import.meta.dirname, "..", LOCKFILE));
    assert.ok(committed, `${LOCKFILE} is missing: npm run self -- lock`);
    assert.deepEqual(lockfile(new GoalGraph(goals)), committed, `${LOCKFILE} is stale: npm run self -- lock, and review what it loosens`);
  });

  it("root every goal but a policy package in a principle", () => {
    const graph = new GoalGraph(goals);
    const principleIds = new Set(principles.map((g) => g.id));
    const policy = (id: string) => graph.governs(id).length > 0 && !graph.get(id).hold;
    const unrooted = graph.all().filter((g) => !g.serves.length && !principleIds.has(g.id) && !policy(g.id));
    assert.deepEqual(unrooted.map((g) => g.id), []);
  });
});
