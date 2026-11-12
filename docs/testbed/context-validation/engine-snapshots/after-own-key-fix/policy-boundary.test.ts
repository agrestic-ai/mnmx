import { it } from "node:test";
import assert from "node:assert/strict";
import { chain, evidence, rig } from "./testing/fixture.ts";
import { GoalGraph } from "./graph.ts";
import { immutablePolicy } from "./goal.ts";

it("detaches constructor and reload inputs, including nested choices and measure metadata", () => {
  const goals = chain();
  const r = rig(goals);
  const lock = r.engine.resolve("checkout").lock;
  const coverage = goals.find((g) => g.id === "coverage")!;
  (coverage.hold as any).min = 1;
  coverage.measure!.version = 99;
  (goals.find((g) => g.id === "base")!.hold as any).choice.push("GPL");
  goals.find((g) => g.id === "checkout")!.governedBy.length = 0;
  assert.equal(r.engine.resolve("checkout").lock, lock);
  assert.equal((r.engine.graph.get("coverage").hold as any).min, 85);
  assert.deepEqual((r.engine.graph.get("base").hold as any).choice, ["MIT", "Apache-2.0"]);
  const next = chain({ coverageMin: 90 });
  r.engine.reload(next);
  const reloaded = r.engine.resolve("checkout").lock;
  assert.notEqual(reloaded, lock);
  (next.find((g) => g.id === "coverage")!.hold as any).min = 1;
  assert.equal((r.engine.graph.get("coverage").hold as any).min, 90);
  assert.equal(r.engine.resolve("checkout").lock, reloaded);
});

it("public graph, read, resolution, check and lock views cannot weaken policy", async () => {
  const r = rig();
  const change = { files: { "src/new.ts": "export const added = true;\n" } };
  const candidate = await r.store.candidate("checkout", r.base, r.base, change);
  const request = { requestId: "boundary", goal: "checkout", base: r.base, change, actor: r.who.ana, why: "test", inputs: evidence(r.who.runner, candidate, 81) };
  const before = await r.engine.check(request);
  assert.equal(before.verdict, "fail");
  const resolution = r.engine.resolve("checkout");
  const view = await r.engine.read("checkout");
  const bound = view.obligations.find((o) => o.boundBy === "coverage")!.bound;
  assert.throws(() => { (bound as any).min = 80; }, TypeError);
  assert.throws(() => { resolution.obligations.length = 0; }, TypeError);
  assert.throws(() => { (resolution.obligations[0]!.definition as any).check = () => true; }, TypeError);
  assert.throws(() => { r.engine.graph.get("checkout").governedBy.length = 0; }, TypeError);
  r.engine.graph.governs("coverage").length = 0;
  r.engine.graph.servedBy("coverage").length = 0;
  assert.deepEqual(r.engine.graph.governs("coverage").map((g) => g.id), ["checkout"]);
  const lock = r.engine.lockfile();
  assert.throws(() => { (lock.goals.checkout!.obligations.find((o) => o.boundBy === "coverage")!.bound as any).min = 80; }, TypeError);
  before.results.length = 0;
  before.locks.checkout = "changed";
  const after = await r.engine.check(request);
  assert.equal(after.verdict, "fail");
  assert.equal(after.locks.checkout, resolution.lock);
});

it("an in-flight check retains the detached policy it started under across reload", async () => {
  const goals = chain();
  const r = rig(goals);
  const change = { files: { "src/new.ts": "new" } };
  const candidate = await r.store.candidate("checkout", r.base, r.base, change);
  const original = r.store.candidate.bind(r.store);
  r.store.candidate = async (...args) => {
    (goals.find((g) => g.id === "coverage")!.hold as any).min = 1;
    r.engine.reload(chain({ coverageMin: 80 }));
    return original(...args);
  };
  const lock = r.engine.resolve("checkout").lock;
  const result = await r.engine.check({ requestId: "inflight", goal: "checkout", base: r.base, change, actor: r.who.ana, why: "test", inputs: evidence(r.who.runner, candidate, 81) });
  assert.equal(result.verdict, "fail");
  assert.equal(result.locks.checkout, lock);
  assert.notEqual(r.engine.resolve("checkout").lock, lock);
});

it("supports nested plain policy values without freezing callers and rejects mutable exotic data", () => {
  const callback = (n: number) => n;
  const input = { nested: { list: [{ value: 1 }] }, callback };
  const snapshot = immutablePolicy(input);
  input.nested.list[0]!.value = 2;
  assert.equal(snapshot.nested.list[0]!.value, 1);
  assert.equal(snapshot.callback, callback);
  assert.equal(Object.isFrozen(callback), false);
  const sparse = new Array(3);
  sparse[0] = "MIT";
  assert.equal(immutablePolicy(sparse).length, 3);
  assert.equal(1 in immutablePolicy(sparse), false);
  const hidden = Object.defineProperty({}, "dynamic", { get: () => 1 });
  for (const choice of [hidden,new Map(), new Date(), { get dynamic() { return 1; } }]) {
    const goals = chain();
    (goals.find((g) => g.id === "base")!.hold as any).choice = choice;
    assert.throws(() => new GoalGraph(goals), /policy data/);
  }
});
