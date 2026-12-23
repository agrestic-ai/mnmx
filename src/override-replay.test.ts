import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Engine } from "./engine.ts";
import { goal } from "./goal.ts";
import { MemoryStore, type Patch } from "./store/memory.ts";
import type { Hash } from "./hash.ts";
import { actors, chain, clock, evidence } from "./testing/fixture.ts";

class Interleaved extends MemoryStore {
  duringCandidate: (() => Promise<void>) | undefined;
  override async candidate(workspace: string, head: Hash | null, base: Hash, change: Patch) {
    const candidate = await super.candidate(workspace, head, base, change);
    const during = this.duringCandidate;
    this.duringCandidate = undefined;
    await during?.();
    return candidate;
  }
}

function setup() {
  const who = actors();
  const time = clock();
  const store = new Interleaved();
  const base = store.seed("checkout", { a: "a" });
  const goals = [...chain(), goal({ id: "other", statement: "Ship other work", owner: who.bo.id,
    governedBy: ["coverage"], workspace: "checkout", nextReview: { at: "2026-12-01T00:00:00.000Z" } })];
  const options = { goals, store, signer: who.engine, trust: who.keys, now: time.now };
  const request = { requestId: "emergency", goal: ["other", "checkout"], base, change: { files: {} },
    actor: who.ana, why: "Restore service", inputs: evidence(who.runner, base, 81),
    override: { holds: ["coverage"], reason: "Outage", expires: "2026-11-02T00:00:00.000Z" } };
  return { who, time, store, goals, options, request, engine: new Engine(options) };
}

describe("override outcome replay", () => {
  for (const invalid of [
    { holds: ["coverage"], reason: "Outage", expires: "invalid" },
    { holds: ["coverage", "coverage"], reason: "Outage" },
  ]) {
    it(`rejects invalid repair metadata before committing: ${JSON.stringify(invalid)}`, async () => {
      const { engine, request, store, who } = setup();
      for (const id of request.goal) {
        await engine.claim({ goal: id, scope: "incident", actor: who.ana,
          estimate: "1", expects: "recovery", why: "Restore service" });
      }
      const head = await store.head("checkout");
      const records = await Promise.all(request.goal.map((id) => engine.records(id)));
      const claims = await Promise.all(request.goal.map((id) => store.claimed(id)));
      const change = { files: { a: "emergency fix" } };
      const candidate = await store.candidate("checkout", head, request.base, change);
      await assert.rejects(engine.submit({ ...request, change, inputs: evidence(who.runner, candidate, 81),
        scope: "incident", override: invalid }));
      assert.equal(await store.head("checkout"), head);
      assert.deepEqual(await Promise.all(request.goal.map((id) => engine.records(id))), records);
      assert.deepEqual(await Promise.all(request.goal.map((id) => store.claimed(id))), claims);
    });
  }

  it("replays the default expiry and single-target repair from the record", async () => {
    const { engine, options, request, time } = setup();
    const single = { ...request, goal: "checkout", override: { holds: ["coverage"], reason: "Outage" } };
    const result = await engine.submit(single);
    assert.ok("repair" in result && result.repair);
    assert.deepEqual(result.repair.nextReview, { at: "2026-11-04T00:00:00.000Z" });
    time.tick(120);
    assert.deepEqual(await new Engine(options).submit(single), { ...result, replayed: true });
    assert.equal((await engine.records("checkout")).length, 1);
  });

  it("returns the complete signed outcome after policy reload, expiry and reopening without effects", async () => {
    const { engine, who, time, store, options, request } = setup();
    const landed = await engine.submit(request);
    assert.equal(landed.kind, "override");
    assert.ok("repair" in landed && landed.repair);
    const historical = await Promise.all(request.goal.map((id) => engine.records(id)));
    const head = await store.head("checkout");
    // A new live claim must survive replay, even though the original request
    // would now fail both its evidence and expired-override gate.
    await engine.claim({ goal: "checkout", scope: "new-work", actor: who.ana,
      estimate: "1", expects: "progress", why: "Next task" });
    const claims = await store.claimed("checkout");
    const before = await Promise.all(request.goal.map((id) => engine.records(id)));
    time.tick(96);
    const changed = chain({ coverageMin: 99 });
    const other = options.goals.find((g) => g.id === "other")!;
    engine.reload([...changed, other]);
    assert.deepEqual(await engine.submit(request), { ...landed, replayed: true });
    const reopened = new Engine({ ...options, goals: [...changed, other] });
    assert.deepEqual(await reopened.submit(request), { ...landed, replayed: true });
    const reversed = await reopened.submit({ ...request, goal: [...request.goal].reverse() });
    assert.deepEqual(reversed, { ...landed, records: [...landed.records].reverse(), replayed: true });
    assert.equal(await store.head("checkout"), head);
    assert.deepEqual(await store.claimed("checkout"), claims);
    assert.deepEqual(await Promise.all(request.goal.map((id) => reopened.records(id))), before);
    assert.equal(historical.flat().filter((r) => r.kind === "override").length, 2);
  });

  it("returns identical complete outcomes when separate engines race a duplicate multi-target override", async () => {
    const { engine, options, request, store } = setup();
    const second = new Engine(options);
    let concurrent: Awaited<ReturnType<typeof second.submit>> | undefined;
    store.duringCandidate = async () => { concurrent = await second.submit(request); };
    const result = await engine.submit(request);
    assert.ok(concurrent);
    assert.equal(concurrent.replayed, false, "the concurrent engine recorded it");
    assert.equal(result.replayed, true);
    assert.deepEqual({ ...result, replayed: false }, { ...concurrent, replayed: false }, "the other returned the same decision");
    assert.ok("repair" in result && result.repair);
    for (const id of request.goal) assert.equal((await engine.records(id)).length, 1);
  });
});
