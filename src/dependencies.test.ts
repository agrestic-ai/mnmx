import { it } from "node:test";
import assert from "node:assert/strict";
import { goal, GoalError, type Goal, type Lifecycle } from "./goal.ts";
import { GoalGraph } from "./graph.ts";
import { dependencyReadiness } from "./dependencies.ts";
import { rig } from "./testing/fixture.ts";
import { Contention } from "./store/store.ts";
import { assertRecord, recordHash, sign, verify, type Record } from "./record.ts";
import { resolve } from "./resolve.ts";

const define = goal.with({ owner: "op:ana", nextReview: { on: "review" } });
const node = (id: string, extra: Partial<Goal> = {}) => define({ id, statement: id, ...extra });
const house = (state: Lifecycle = "active") => [
  node("frame", { state }),
  node("plumbing", { workspace: "checkout", dependsOn: ["frame"] }),
];
const finished = [{ goal: "frame", state: "finished" as const }];
const active = [{ goal: "frame", state: "active" as const }];
function requests(r: ReturnType<typeof rig>) {
  return {
    claim: { goal: "plumbing", scope: "pipes", actor: r.who.ana, estimate: "one day", expects: "water flows", why: "install pipes" },
    submit: { goal: "plumbing", requestId: "install", base: r.base, change: { files: { "pipes.txt": "installed" } }, actor: r.who.ana, why: "install pipes" },
  };
}

it("accepts omitted dependencies and validates authoring and raw graph inputs [goal.unit#dependencies]", () => {
  const plain = node("plain");
  assert.deepEqual(plain.dependsOn, []);
  const { dependsOn: _oldField, ...legacy } = plain;
  assert.deepEqual(dependencyReadiness(new GoalGraph([legacy]), "plain"), { satisfied: true, prerequisites: [] });
  for (const dependsOn of [null, "frame", [7], [""], ["bad/id"], ["frame", "frame"], new Array(1)]) {
    assert.throws(() => node("plumbing", { dependsOn } as Partial<Goal>), GoalError);
    assert.throws(() => new GoalGraph([node("frame"), { ...plain, dependsOn } as Goal]), GoalError);
  }
});

it("rejects unknown prerequisites and dependency cycles with their paths [graph#acyclic]", () => {
  assert.throws(() => new GoalGraph([node("p", { dependsOn: ["missing"] })]), /p dependsOn: unknown goal "missing"/);
  assert.throws(() => new GoalGraph([node("p", { dependsOn: ["p"] })]), /dependsOn cycle: p → p/);
  assert.throws(() => new GoalGraph([
    node("a", { dependsOn: ["b"] }), node("b", { dependsOn: ["c"] }), node("c", { dependsOn: ["a"] }),
  ]), /dependsOn cycle: a → b → c → a/);
});

it("refuses invalid lifecycle states before they can prevent signed dependency rejections [goal.unit#lifecycle]", async () => {
  const r = rig(house());
  const previous = r.engine.graph;
  for (const state of ["done", "", null, 1, {}, []]) {
    assert.throws(() => node("frame", { state } as Partial<Goal>), (error: Error) =>
      error instanceof GoalError && /frame.*lifecycle/.test(error.message));
    const raw = house().map((g) => g.id === "frame" ? { ...g, state } as Goal : g);
    assert.throws(() => new GoalGraph(raw), GoalError);
    assert.throws(() => r.engine.reload(raw), GoalError);
    assert.equal(r.engine.graph, previous, "a failed reload must preserve the valid definitions");
  }
  const { state: _missing, ...raw } = house()[0]!;
  assert.throws(() => new GoalGraph([raw as Goal]), GoalError, "raw goals must declare a lifecycle");
  assert.equal(node("default").state, "active", "the authoring helper still defaults omitted state");
  const out = await r.engine.submit(requests(r).submit);
  assert.equal(out.kind, "reject");
  assert.deepEqual(out.records[0]!.dependencies, active);
});

it("validates deep prerequisite chains without recursion and still reports cycles [graph#acyclic]", () => {
  const count = 12_000;
  const goals = Array.from({ length: count }, (_, index) => node(`stage${index}`, {
    state: "finished", dependsOn: index + 1 < count ? [`stage${index + 1}`] : [],
  }));
  const graph = new GoalGraph(goals);
  assert.deepEqual(graph.dependencies("stage0").map((g) => g.id), ["stage1"]);
  assert.equal(dependencyReadiness(graph, "stage0").satisfied, true);
  goals[count - 1]!.dependsOn = [`stage${count - 3}`];
  assert.throws(() => new GoalGraph(goals), (error: Error) => error instanceof GoalError &&
    error.message === `dependsOn cycle: stage${count - 3} → stage${count - 2} → stage${count - 1} → stage${count - 3}`);
});

it("keeps dependency traversal independent of purpose and policy [graph#edges]", () => {
  const policy = define({ id: "frame", statement: "frame", state: "finished", serves: ["plumbing"],
    hold: { min: 1 }, measure: { from: "artifact:frame", version: 1, unit: "count", value: (n: number) => n } });
  const graph = new GoalGraph([policy, node("plumbing", { dependsOn: ["frame"], governedBy: ["other"] }),
    node("other", { dependsOn: ["plumbing"] })]);
  assert.deepEqual(graph.dependencies("plumbing").map((g) => g.id), ["frame"]);
  assert.deepEqual(graph.dependents("frame").map((g) => g.id), ["plumbing"]);
  assert.deepEqual(graph.dependencies("frame"), []);
  assert.deepEqual(graph.dependents("other"), []);
  assert.deepEqual(graph.below("frame"), [], "dependencies do not roll up feedback");
  assert.deepEqual(resolve(graph, "plumbing").obligations, [], "dependencies do not inherit holds");
  assert.equal(dependencyReadiness(graph, "other").satisfied, false, "governance does not make a prerequisite finished");
  assert.throws(() => graph.dependents("missing"), /unknown goal/);
});

it("requires every direct prerequisite to finish, without recursively invalidating finished work [graph#dependency-readiness]", () => {
  for (const state of ["active", "waiting", "blocked", "finished", "stopped"] as const) {
    const graph = new GoalGraph([node("foundation"), node("z", { state: "finished", dependsOn: ["foundation"] }),
      node("a", { state }), node("p", { dependsOn: ["z", "a"] })]);
    assert.deepEqual(dependencyReadiness(graph, "p"), {
      satisfied: state === "finished", prerequisites: [{ goal: "a", state }, { goal: "z", state: "finished" }],
    });
  }
});

it("orders distinct Unicode prerequisite ids consistently regardless of declaration order [graph#dependency-readiness]", () => {
  // These are different git refs, even though locale collation treats them as equal.
  const ids = ["é", "e\u0301", "z"];
  const prerequisites = ids.map((id) => node(id, { state: "finished" }));
  const readiness = (dependsOn: string[]) => dependencyReadiness(new GoalGraph([
    ...prerequisites, node("plumbing", { dependsOn }),
  ]), "plumbing");
  assert.deepEqual(readiness(ids), readiness([...ids].reverse()));
  assert.deepEqual(readiness(ids).prerequisites.map((p) => p.goal), [...ids].sort());
});

it("freezes dependency definitions and preserves the old graph after a failed reload [goal.unit#dependencies]", async () => {
  const definitions = house();
  const r = rig(definitions);
  definitions[1]!.dependsOn!.length = 0;
  definitions[0]!.state = "finished";
  assert.deepEqual((await r.engine.read("plumbing")).dependencies, { satisfied: false, prerequisites: active });
  assert.throws(() => r.engine.graph.get("plumbing").dependsOn!.push("other"), TypeError);
  const returned = r.engine.graph.dependencies("plumbing");
  returned.length = 0;
  assert.equal(r.engine.graph.dependencies("plumbing").length, 1);
  assert.throws(() => r.engine.reload([node("plumbing", { dependsOn: ["missing"] })]), GoalError);
  assert.equal((await r.engine.read("plumbing")).dependencies.satisfied, false);
  r.engine.reload(house("finished"));
  const view = await r.engine.read("plumbing");
  view.dependencies.prerequisites[0]!.state = "active";
  assert.equal((await r.engine.read("plumbing")).dependencies.satisfied, true);
});

it("refuses blocked claims before store preparation and names every unfinished prerequisite [claims#dependencies]", async () => {
  const r = rig([...house(), node("permit", { state: "stopped" })].map((g) => g.id === "plumbing" ? { ...g, dependsOn: ["permit", "frame"] } : g));
  r.store.prepareClaim = async () => { assert.fail("must not prepare a blocked claim"); };
  r.store.write = async () => { assert.fail("must not write a blocked claim"); };
  await assert.rejects(r.engine.claim(requests(r).claim), (e: Error) => e instanceof GoalError &&
    e.message === "plumbing: prerequisite frame is active; requires finished\nplumbing: prerequisite permit is stopped; requires finished");
  assert.deepEqual(await r.store.claimed("plumbing"), []);
  assert.deepEqual(await r.engine.records("plumbing"), []);
});

it("previews and records dependency rejection, then requires a new request id after completion [submit#dependencies]", async () => {
  const r = rig(house());
  const { submit, claim } = requests(r);
  const preview = await r.engine.check(submit);
  assert.equal(preview.verdict, "fail");
  assert.deepEqual(preview.dependencies.plumbing, { satisfied: false, prerequisites: active });
  assert.deepEqual(await r.store.records("plumbing"), []);
  const rejected = await r.engine.submit(submit);
  assert.equal(rejected.kind, "reject");
  if (rejected.kind !== "reject") assert.fail("expected rejection");
  assert.deepEqual(rejected.reasons, preview.blocks);
  assert.deepEqual(rejected.records[0]!.dependencies, active);
  assert.equal(await r.store.head("checkout"), r.base);
  r.engine.reload(house("finished"));
  assert.deepEqual(await r.engine.submit(submit), { ...rejected, replayed: true });
  const acquired = await r.engine.claim(claim);
  assert.ok(acquired.held);
  assert.deepEqual(acquired.record.dependencies, finished);
  const land = await r.engine.submit({ ...submit, requestId: "install-after-frame", scope: claim.scope });
  assert.equal(land.kind, "land");
  assert.deepEqual(land.records[0]!.dependencies, finished);
  assert.deepEqual(await r.store.claimed("plumbing"), []);
  assert.notEqual(await r.store.head("checkout"), r.base);
});

it("previews dependency blocks before preparing candidates or evaluating holds [submit#dependencies] [submit#check-preview]", async () => {
  const inspection = define({ id: "inspection", statement: "inspection passes", hold: { choice: true },
    measure: { from: "artifact:inspection", version: 1, check: (value: boolean, wanted: boolean) => value === wanted } });
  const r = rig([...house().map((g) => g.id === "plumbing" ? { ...g, governedBy: ["inspection"] } : g), inspection]);
  const request = { ...requests(r).submit, base: "not-a-commit" };
  r.store.candidate = async () => { assert.fail("a blocked goal must not prepare a candidate"); };
  const preview = await r.engine.check(request);
  assert.equal(preview.verdict, "fail");
  assert.equal(preview.head, r.base);
  assert.equal(preview.candidate, null);
  assert.deepEqual(preview.results, []);
  assert.deepEqual(preview.rejectedInputs, []);
  assert.deepEqual(preview.dependencies.plumbing, { satisfied: false, prerequisites: active });
  assert.deepEqual(preview.blocks, ["plumbing: prerequisite frame is active; requires finished"]);
  assert.deepEqual(await r.engine.records("plumbing"), [], "preview writes no record");
  const out = await r.engine.submit(request);
  assert.equal(out.kind, "reject");
  if (out.kind !== "reject") assert.fail("expected rejection");
  assert.deepEqual(out.reasons, preview.blocks);
  assert.equal(await r.store.head("checkout"), r.base);
  await assert.rejects(r.engine.check({ ...request, actor: r.who.builder }), /must act on behalf of a named person/,
    "early gate failures must still validate accountability");
});

it("reopening a prerequisite blocks existing claims from landing but permits checkpoint, review and release [claims#dependencies]", async () => {
  const r = rig(house("finished"));
  const { claim, submit } = requests(r);
  const held = await r.engine.claim(claim);
  assert.ok(held.held);
  r.engine.reload(house());
  await r.engine.checkpoint({ ...claim, head: r.base });
  await r.engine.observe({ goal: "plumbing", requestId: "review", actor: r.who.ana, why: "review existing work" });
  assert.equal((await r.engine.read("plumbing")).goal.state, "active");
  assert.equal((await r.engine.read("plumbing")).certification, "certified");
  await r.engine.due();
  const rejected = await r.engine.submit({ ...submit, scope: claim.scope });
  assert.equal(rejected.kind, "reject");
  assert.equal(await r.store.head("checkout"), r.base);
  assert.deepEqual(await r.store.claimed("plumbing"), [held.lock]);
  assert.equal(await r.engine.release(claim), true);
  for (const state of ["waiting", "blocked"] as const) {
    r.engine.reload(house("finished").map((g) => g.id === "plumbing" ? { ...g, state } : g));
    const view = await r.engine.read("plumbing");
    assert.equal(view.dependencies.satisfied, true);
    assert.equal(view.goal.state, state);
    await assert.rejects(r.engine.claim(claim), /only active goals take claims/);
  }
});

it("rejects all targets atomically, including when the prerequisite is submitted alongside its dependent [submit#dependencies]", async () => {
  const r = rig(house().map((g) => ({ ...g, workspace: "checkout" })));
  const submit = { ...requests(r).submit, goal: ["frame", "plumbing"] };
  const preview = await r.engine.check(submit);
  assert.deepEqual(preview.dependencies.frame, { satisfied: true, prerequisites: [] });
  assert.equal(preview.verdict, "fail");
  const out = await r.engine.submit(submit);
  assert.equal(out.kind, "reject");
  assert.deepEqual(out.records.map((r) => r.goal), ["frame", "plumbing"]);
  assert.equal(out.records[0]!.dependencies, undefined);
  assert.deepEqual(out.records[1]!.dependencies, active);
  assert.equal(await r.store.head("checkout"), r.base);
});

it("break-glass cannot bypass dependencies, and successful overrides retain the prerequisite snapshot [submit#dependencies] [records#dependencies]", async () => {
  const policy = define({ id: "inspection", statement: "inspected", hold: { choice: true },
    measure: { from: "artifact:inspection", version: 1, check: (ok: boolean, wanted: boolean) => ok === wanted } });
  const definitions = (state: Lifecycle) => [...house(state).map((g) => g.id === "plumbing" ? { ...g, governedBy: ["inspection"] } : g), policy];
  const r = rig(definitions("active"));
  const submit = { ...requests(r).submit, override: { holds: ["inspection"], reason: "emergency" } };
  assert.equal((await r.engine.check(submit)).verdict, "fail");
  const blocked = await r.engine.submit(submit);
  assert.equal(blocked.kind, "reject");
  assert.equal(await r.store.head("checkout"), r.base);
  r.engine.reload(definitions("finished"));
  const overridden = await r.engine.submit({ ...submit, requestId: "emergency-after-frame" });
  assert.equal(overridden.kind, "override");
  assert.deepEqual(overridden.records[0]!.dependencies, finished);
});

it("dependency changes leave measured obligations, certification locks and loosenings unchanged [graph#dependency-readiness]", () => {
  const r = rig(house());
  const before = r.engine.lockfile();
  const next = [node("frame", { state: "stopped" }), node("plumbing", { workspace: "checkout" })];
  assert.deepEqual(r.engine.loosenings(next), []);
  r.engine.reload(next);
  assert.deepEqual(r.engine.lockfile(), before);
});

for (const operation of ["claim", "check", "submit"] as const) {
  it(`${operation} retains dependency states across an in-flight reload [submit#no-self-grading] [records#dependencies]`, async () => {
    const r = rig(house("finished"));
    const { claim, submit } = requests(r);
    if (operation === "claim") {
      const prepare = r.store.prepareClaim.bind(r.store);
      r.store.prepareClaim = async (...args) => { r.engine.reload(house()); return prepare(...args); };
      const out = await r.engine.claim(claim);
      assert.ok(out.held);
      assert.deepEqual(out.record.dependencies, finished);
    } else {
      const candidate = r.store.candidate.bind(r.store);
      r.store.candidate = async (...args) => { r.engine.reload(house()); return candidate(...args); };
      if (operation === "check") {
        const out = await r.engine.check(submit);
        assert.equal(out.verdict, "pass");
        assert.deepEqual(out.dependencies.plumbing, { satisfied: true, prerequisites: finished });
      } else {
        const out = await r.engine.submit(submit);
        assert.equal(out.kind, "land");
        assert.deepEqual(out.records[0]!.dependencies, finished);
      }
    }
    assert.equal((await r.engine.read("plumbing")).dependencies.satisfied, false);
    assert.equal((await r.engine.submit({ ...submit, requestId: "later" })).kind, "reject");
  });
}

it("records the gated dependency state on a measured rejection across a reload [records#dependencies]", async () => {
  const inspection = define({ id: "inspection", statement: "inspection passes", hold: { choice: true },
    measure: { from: "artifact:inspection", version: 1, check: (value: boolean, wanted: boolean) => value === wanted } });
  const definitions = (state: Lifecycle) => [...house(state).map((g) => g.id === "plumbing" ? { ...g, governedBy: ["inspection"] } : g), inspection];
  const r = rig(definitions("finished"));
  const candidate = r.store.candidate.bind(r.store);
  r.store.candidate = async (...args) => { r.engine.reload(definitions("active")); return candidate(...args); };
  const request = requests(r).submit;
  const out = await r.engine.submit(request);
  assert.equal(out.kind, "reject");
  assert.ok(out.records[0]!.results.length, "the rejection includes measured results");
  assert.deepEqual(out.records[0]!.dependencies, finished);
  assert.ok(verify(out.records[0]!, r.who.keys.verify));
  assert.equal((await r.engine.read("plumbing")).dependencies.satisfied, false);
  assert.equal(await r.store.head("checkout"), r.base);
  assert.deepEqual(await r.engine.submit(request), { ...out, replayed: true });
});

it("a contended submit retries under its captured definitions and audits them [submit#retry-concurrent]", async () => {
  const r = rig(house("finished"));
  const write = r.store.write.bind(r.store);
  let attempts = 0;
  r.store.write = async (writes) => {
    if (++attempts === 1) {
      r.engine.reload(house());
      throw new Contention("another writer moved the chain");
    }
    return write(writes);
  };
  const out = await r.engine.submit(requests(r).submit);
  assert.equal(attempts, 2);
  assert.equal(out.kind, "land");
  assert.deepEqual(out.records[0]!.dependencies, finished);
  assert.equal((await r.engine.read("plumbing")).dependencies.satisfied, false);
});

it("queued submissions retain the dependencies in force when called [submit#no-self-grading]", async () => {
  const r = rig(house("finished"));
  let entered!: () => void;
  let resume!: () => void;
  const started = new Promise<void>((resolve) => { entered = resolve; });
  const paused = new Promise<void>((resolve) => { resume = resolve; });
  const candidate = r.store.candidate.bind(r.store);
  let first = true;
  r.store.candidate = async (...args) => {
    if (first) { first = false; entered(); await paused; }
    return candidate(...args);
  };
  const request = requests(r).submit;
  const pending = r.engine.submit(request);
  await started;
  const queued = r.engine.submit({ ...request, requestId: "queued", change: { files: { "taps.txt": "installed" } } });
  r.engine.reload(house());
  resume();
  const outcomes = await Promise.all([pending, queued]);
  for (const outcome of outcomes) {
    assert.equal(outcome.kind, "land");
    assert.deepEqual(outcome.records[0]!.dependencies, finished);
  }
  assert.equal((await r.engine.check({ ...request, requestId: "new" })).verdict, "fail");
});

it("dependency metadata is signed, detached, validated and optional for historical records [records#dependencies]", async () => {
  const r = rig(house());
  const out = await r.engine.submit(requests(r).submit);
  const record = out.records[0]!;
  assert.ok(verify(record, r.who.keys.verify));
  assert.throws(() => { record.dependencies![0]!.state = "finished"; }, TypeError);
  assert.equal(verify({ ...record, dependencies: finished }, r.who.keys.verify), false);
  const { signature: _signature, cosign: _cosign, dependencies: _dependencies, ...unsigned } = record;
  const metadata = [{ goal: "frame", state: "active" as Lifecycle }];
  const copy = sign({ ...unsigned, dependencies: metadata }, r.who.ana, r.who.engine);
  metadata[0]!.state = "finished";
  assert.deepEqual(copy.dependencies, active);
  for (const dependencies of [null, {}, [null], [{ goal: "frame", state: "done" }], [{ goal: "bad/id", state: "active" }], [...active, ...active]]) {
    const malformed = { ...record, dependencies };
    assert.throws(() => assertRecord(malformed), /invalid record shape/);
    assert.equal(verify(malformed as Record, () => true), false);
  }
  const historical = sign(unsigned, r.who.ana, r.who.engine);
  assert.ok(verify(historical, r.who.keys.verify));
  assert.equal(historical.dependencies, undefined);
  assert.equal(recordHash(JSON.parse(JSON.stringify(historical))), recordHash(historical));
});
