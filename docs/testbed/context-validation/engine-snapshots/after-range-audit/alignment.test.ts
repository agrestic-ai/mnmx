import { it } from "node:test";
import assert from "node:assert/strict";
import { Engine } from "./engine.ts";
import { goal } from "./goal.ts";
import { MemoryStore } from "./store/memory.ts";
import type { Record } from "./record.ts";
import { actors, chain, COVERAGE, evidence, rig } from "./testing/fixture.ts";

it("selects the current complete identity after reload, including unrecorded versions [series#measure-only]", async () => {
  const { engine, store, who, base } = rig();
  const change = { files: { "new.ts": "x" } };
  const candidate = await store.candidate("checkout", base, base, change);
  await engine.submit({ goal: "checkout", requestId: "percent", base, change, actor: who.ana, why: "w", inputs: evidence(who.runner, candidate, 90) });
  const changed = chain().map((g) => g.measure?.from === COVERAGE.from ? { ...g, measure: { ...g.measure, unit: "lines" } } : g);
  engine.reload(changed);
  await engine.submit({ goal: "checkout", requestId: "lines", base: candidate, change, actor: who.ana, why: "w", inputs: evidence(who.runner, candidate, 92) });
  assert.deepEqual((await engine.series("coverage", COVERAGE.from)).map((p) => p.value), [92]);
  assert.deepEqual((await engine.series("coverage", COVERAGE.from, { unit: "%" })).map((p) => p.value), [90]);
  assert.deepEqual((await engine.signals("coverage")).quantity!.trajectory.map((p) => p.value), [92]);
  engine.reload(changed.map((g) => g.measure?.from === COVERAGE.from ? { ...g, measure: { ...g.measure, version: 3 } } : g));
  assert.deepEqual(await engine.series("coverage", COVERAGE.from), []);
  assert.deepEqual((await engine.signals("coverage")).quantity!.trajectory, []);
});

it("statement-only serving goals do not suppress drift [signals#drift]", async () => {
  const goals = chain().map((g) => g.id === "tests.trustworthy" ? { ...g, criteria: { ...g.criteria!, scale: { 1: "a", 2: "b", 3: "c", 4: "d", 5: "e" } } } : g);
  const { engine, who, time, base } = rig(goals);
  await engine.observe({ goal: "checkout", requestId: "pass", actor: who.ana, why: "w", inputs: evidence(who.runner, base, 90) });
  for (const score of [5, 4, 3, 2, 1]) {
    time.tick(168);
    await engine.judge({ goal: "tests.trustworthy", requestId: `j${score}`, subject: base, score, actor: who.judgeRunner, onBehalfOf: who.ana.id, judge: "test-reviewer@rev", why: "w" });
  }
  const before = (await engine.signals("tests.trustworthy")).drift;
  assert.equal(before.drifting, true);
  engine.reload([...goals, goal({ id: "statement", owner: "op:ana", statement: "Supports quality", nextReview: { on: "new evidence" }, serves: ["tests.trustworthy"] })]);
  assert.deepEqual((await engine.signals("tests.trustworthy")).drift, before);
});

it("current-state work stays bounded as verified history grows [code.cost#incremental] [code.cost#rebuildable]", async (t) => {
  class Counted extends MemoryStore {
    visits = 0;
    override async records(id: string, after?: string): Promise<Record[]> {
      return (await super.records(id, after)).map((record) => new Proxy(record, {
        get: (target, property, receiver) => { this.visits++; return Reflect.get(target, property, receiver); },
      }));
    }
  }
  const visits = [];
  for (const size of [32, 256]) {
    const who = actors();
    const store = new Counted();
    const base = store.seed("checkout", {});
    const options = { goals: chain(), store, signer: who.engine, trust: who.keys };
    const engine = new Engine(options);
    const request = { goal: "checkout", requestId: "land", base, change: { files: {} }, actor: who.ana, why: "w", inputs: evidence(who.runner, base, 90) };
    await engine.submit(request);
    for (let i = 0; i < size; i++) await engine.observe({ ...request, requestId: `o${i}` });
    await engine.read("checkout"); // Cold reconstruction is separate from warm work.
    store.visits = 0;
    await engine.read("checkout");
    await engine.due();
    await engine.check(request);
    await engine.submit(request);
    await engine.observe({ ...request, requestId: "new" });
    await engine.read("checkout");
    visits.push(store.visits);
    const reopened = new Engine(options);
    assert.deepEqual(await reopened.read("checkout"), await engine.read("checkout"));
    await reopened.observe({ ...request, requestId: "external", inputs: evidence(who.runner, base, 60) });
    assert.equal((await engine.read("checkout")).certification, "failing");
    engine.reload(chain({ coverageMin: 95 }));
    assert.equal((await engine.read("checkout")).certification, "stale");
    const concurrent = await Promise.all([engine.read("checkout"), engine.read("checkout")]);
    assert.deepEqual(concurrent[0], concurrent[1]);
  }
  t.diagnostic(`Warm record property visits at 32 and 256 historical observations: ${visits.join(", ")}`);
  assert.ok(visits[1]! <= visits[0]! * 1.2, `record property visits grew with history: ${visits}`);
});
