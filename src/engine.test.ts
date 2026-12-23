import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { acceptanceInput, approval, demonstrated, goal, measureKey, type Goal } from "./goal.ts";
import { hashOf, type Hash } from "./hash.ts";
import { attest, attestationId, Inputs } from "./inputs.ts";
import { evaluateAll } from "./measure.ts";
import { recordHash, sign, verify, verifyChain, type Record, type Unsigned } from "./record.ts";
import { agreement } from "./judge.ts";
import { ChainError, Engine } from "./engine.ts";
import { MemoryStore, type Patch } from "./store/memory.ts";
import { Contention, type Write } from "./store/store.ts";
import { ed25519Signer } from "./signing.ts";
import { actors, chain, clock, COVERAGE, evidence, rig } from "./testing/fixture.ts";
import type { Landed, Rejected } from "./submit.ts";

const patch = (name: string): Patch => ({ files: { [`src/${name}.ts`]: `export const ${name} = true;\n` } });
const review = { nextReview: { at: "2026-12-01T00:00:00.000Z" } };

/** A memory store that runs `during` once, while a submit is measuring: the moment another writer could act. */
class Interleaved extends MemoryStore {
  during: (() => Promise<void>) | null = null;
  override async candidate(workspace: string, head: Hash | null, base: Hash, change: Patch): Promise<Hash> {
    const candidate = await super.candidate(workspace, head, base, change);
    const during = this.during;
    this.during = null;
    if (during) await during();
    return candidate;
  }
}

/** A memory store whose writes fail on demand, as a full disk would. */
class Flaky extends MemoryStore {
  fail = false;
  /** Every write handed to the store, so a test can see how a step was split. */
  readonly writes: Write[][] = [];
  override async write(writes: Write[]): Promise<void> {
    this.writes.push(writes);
    if (this.fail) throw new Error("disk full");
    return super.write(writes);
  }
}

/** An engine over a given store, with the fixture's chain and actors. */
function over<S extends MemoryStore>(store: S, goals: Goal[] = chain()) {
  const who = actors();
  const time = clock();
  const base = store.seed("checkout", { "src/index.ts": "export const v = 1;\n" });
  const engine = new Engine<Patch>({ goals, store, signer: who.engine, trust: who.keys, now: time.now });
  return { who, time, store, base, engine };
}

/** checkout and payments share a workspace; payments inherits ts-style's min 80, checkout coverage's min 85. */
function twoTargets() {
  const payments = goal({ id: "payments", statement: "Payments ship from the checkout repo.", owner: "op:bo", serves: ["tests.trustworthy"], governedBy: ["ts-style"], workspace: "checkout", ...review });
  return rig([...chain(), payments]);
}

/** checkout also adopts a security sign-off that only op:sec can give. */
function approvals() {
  const security = goal({ id: "security", statement: "A security reviewer signs off every change.", owner: "team:security", hold: true, measure: approval(["op:sec"]), ...review });
  const goals = [...chain().map((g) => (g.id === "checkout" ? { ...g, governedBy: [...g.governedBy, "security"] } : g)), security];
  const r = rig(goals);
  const { signer: sec, publicKey } = ed25519Signer("op:sec");
  r.who.keys.add("op:sec", publicKey);
  return { ...r, sec, from: "approval:op:sec" };
}

/** A goal broken glass on, with its override already expired. */
async function expiredOverride() {
  const r = rig();
  const { who, time, store, base, engine } = r;
  const change = patch("hotfix");
  const candidate = await store.candidate("checkout", base, base, change);
  const out = (await engine.submit({ requestId: "o1", goal: "checkout", base, change, actor: who.ana, why: "outage", inputs: evidence(who.runner, candidate, 60), override: { holds: ["coverage"], reason: "INC-9" } })) as Landed;
  time.tick(80);
  return { ...r, head: candidate, repair: out.repair!.id };
}

describe("submit", () => {
  it("measures the candidate, base plus change, against every hold governing the target [submit#measures-candidate]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("a");
    const candidate = await store.candidate("checkout", base, base, change);
    assert.deepEqual(store.files("checkout", candidate), { "src/index.ts": "export const v = 1;\n", "src/a.ts": "export const a = true;\n" });

    const inputs = evidence(who.runner, candidate, 91);
    const out = (await engine.submit({ requestId: "r1", goal: "checkout", base, change, actor: who.ana, why: "add a", inputs })) as Landed;
    assert.equal(out.kind, "land");
    assert.equal(out.head, candidate);
    const results = out.records[0]!.results;
    assert.deepEqual(results.map((r) => [measureKey(r.measure), r.verdict]), [["artifact:licenses@1", "pass"], ["artifact:coverage.changed@2 %", "pass"]]);
    assert.deepEqual(results.map((r) => r.input).sort(), inputs.map(attestationId).sort(), "each result read the evidence attested about the candidate");

    const baseOnly = await engine.check({ requestId: "r1b", goal: "checkout", base: candidate, change: patch("b"), actor: who.ana, why: "b", inputs: evidence(who.runner, candidate, 91) });
    assert.equal(baseOnly.verdict, "unknown", "evidence about the base is not evidence about base plus change");
  });

  it("lands and records in one write: a write that fails leaves no land, no record and the claim still held [submit#one-write]", async () => {
    const { who, store, base, engine } = over(new Flaky());
    await engine.claim({ goal: "checkout", scope: "atomic", actor: who.ana, estimate: "1h", expects: "x", why: "w" });
    const change = patch("atomic");
    const candidate = await store.candidate("checkout", base, base, change);
    const s = { requestId: "r0", goal: "checkout", base, change, actor: who.ana, why: "a", scope: "atomic", inputs: evidence(who.runner, candidate, 90) };
    store.fail = true;
    await assert.rejects(engine.submit(s), /disk full/);
    assert.equal(await store.head("checkout"), base, "no unrecorded land");
    assert.deepEqual((await engine.records("checkout")).map((r) => r.kind), ["claim"], "no land record without the land");
    assert.equal((await store.claimed("checkout")).length, 1, "the claim it would complete is still held");

    store.fail = false;
    const before = store.writes.length;
    assert.equal((await engine.submit(s)).kind, "land");
    assert.equal(store.writes.length - before, 1, "one write, not one per part");
    assert.deepEqual(store.writes.at(-1)!.map((w) => w.op).sort(), ["append", "land", "release"]);
    assert.ok(store.writes.at(-1)!.some((w) => w.op === "append" && w.inputs?.length), "the inputs read travel in the same write");
    assert.equal(await store.head("checkout"), candidate);
    assert.deepEqual((await engine.records("checkout")).map((r) => r.kind), ["claim", "land"]);
    assert.deepEqual(await store.claimed("checkout"), []);
  });

  it("records a rejection with the results and blocks that stopped it [submit#rejected]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("b");
    const candidate = await store.candidate("checkout", base, base, change);
    const out = (await engine.submit({ requestId: "r2", goal: "checkout", base, change, actor: who.ana, why: "b", inputs: evidence(who.runner, candidate, 82) })) as Rejected;
    assert.equal(out.kind, "reject");
    assert.equal(await store.head("checkout"), base);
    const record = (await engine.records("checkout")).at(-1)!;
    assert.equal(record.kind, "reject");
    assert.equal(record.requestId, "r2");
    assert.deepEqual(record.results.map((r) => [r.goal, r.verdict, r.value]), [["base", "pass", undefined], ["coverage", "fail", 82]]);
    assert.deepEqual(record.reasons, out.reasons);
    assert.equal(record.head, undefined, "a reject moves no head");
  });

  it("names a block after the goal whose bound binds [goal.unit#binding-goal]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("b");
    const candidate = await store.candidate("checkout", base, base, change);
    // ts-style imposes min 80 and coverage tightens it to 85: 82 fails coverage's bound, not ts-style's.
    const out = (await engine.submit({ requestId: "r2", goal: "checkout", base, change, actor: who.ana, why: "b", inputs: evidence(who.runner, candidate, 82) })) as Rejected;
    assert.match(out.reasons[0]!, /^coverage: artifact:coverage.changed@2 % fail \(82\) — 82 is below min 85/);
    const view = await engine.read("checkout");
    assert.deepEqual(view.obligations.map((o) => [o.measure, o.imposedBy, o.boundBy]), [["artifact:licenses@1", "base", "base"], ["artifact:coverage.changed@2 %", "ts-style", "coverage"]]);
  });

  it("treats missing evidence as unknown, which never passes [goal.unit#verdicts]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("c");
    const preview = await engine.check({ requestId: "r3", goal: "checkout", base, change, actor: who.ana, why: "c", inputs: [] });
    assert.equal(preview.verdict, "unknown");
    assert.ok(preview.results.every((r) => r.verdict === "unknown"));
    const out = await engine.submit({ requestId: "r3", goal: "checkout", base, change, actor: who.ana, why: "c", inputs: [] });
    assert.equal(out.kind, "reject", "unknown is not a pass");
    assert.equal(await store.head("checkout"), base);
  });

  it("returns the complete prior outcome for a repeated request id, rejections included [submit#request-id]", async () => {
    const { who, store, base, engine } = twoTargets();
    const change = patch("d");
    const candidate = await store.candidate("checkout", base, base, change);
    const s = { requestId: "r4", goal: ["checkout", "payments"], base, change, actor: who.ana, why: "d", inputs: evidence(who.runner, candidate, 90) };
    const first = (await engine.submit(s)) as Landed;
    const again = (await engine.submit(s)) as Landed;
    assert.equal(again.kind, "land");
    assert.deepEqual(again.records.map(recordHash), first.records.map(recordHash), "every target's record");
    assert.equal((await engine.records("checkout")).length, 1);
    assert.equal((await engine.records("payments")).length, 1);

    const low = patch("low");
    const lowCandidate = await store.candidate("checkout", candidate, candidate, low);
    const r = { requestId: "r5", goal: "checkout", base: candidate, change: low, actor: who.ana, why: "low", inputs: evidence(who.runner, lowCandidate, 70) };
    const rejected = (await engine.submit(r)) as Rejected;
    const replayed = (await engine.submit({ ...r, inputs: evidence(who.runner, lowCandidate, 99) })) as Rejected;
    assert.equal(replayed.kind, "reject", "the recorded outcome, not a fresh evaluation");
    assert.deepEqual(replayed.reasons, rejected.reasons);
    assert.equal((await engine.records("checkout")).filter((x) => x.kind === "reject").length, 1);
  });

  it("says whether the decision it returned was recorded by this call or replayed [submit#request-id]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("retry");
    const candidate = await store.candidate("checkout", base, base, change);
    const s = { requestId: "r4r", goal: "checkout", base, change, actor: who.ana, why: "retry", inputs: evidence(who.runner, candidate, 90) };
    assert.equal((await engine.submit(s) as Landed).replayed, false, "the first submit records the decision");
    const again = (await engine.submit(s)) as Landed;
    assert.equal(again.replayed, true, "the repeat answers from the chain");
    assert.deepEqual(again.records.map(recordHash), (await engine.records("checkout")).map(recordHash), "and nothing new was written");

    const low = patch("low");
    const lowCandidate = await store.candidate("checkout", candidate, candidate, low);
    const r = { requestId: "r5r", goal: "checkout", base: candidate, change: low, actor: who.ana, why: "low", inputs: evidence(who.runner, lowCandidate, 70) };
    assert.equal((await engine.submit(r) as Rejected).replayed, false, "a fresh rejection records too");
    assert.equal((await engine.submit(r) as Rejected).replayed, true, "and a repeat of it says so");
    assert.equal((await engine.records("checkout")).filter((x) => x.kind === "reject").length, 1);
  });

  it("measures each queued submit against the head it lands on [submit#queue]", async () => {
    const { who, store, base, engine } = rig();
    const a = patch("g1");
    const b = patch("g2");
    const ca = await store.candidate("checkout", base, base, a);
    const cab = await store.candidate("checkout", ca, base, b);
    const [ra, rb] = await Promise.all([
      engine.submit({ requestId: "r8a", goal: "checkout", base, change: a, actor: who.ana, why: "a", inputs: evidence(who.runner, ca, 90) }),
      engine.submit({ requestId: "r8b", goal: "checkout", base, change: b, actor: who.ana, why: "b", inputs: evidence(who.runner, cab, 90) }),
    ]);
    assert.equal(ra.kind, "land");
    assert.equal(rb.kind, "land", "the second was measured after the first landed, on the head it actually lands on");
    assert.equal((rb as Landed).head, cab);
    assert.equal(await store.head("checkout"), cab);
  });

  it("carries a change onto the moved head, makes stale evidence unknown, and records a conflict [submit#carry]", async () => {
    const { who, store, base, engine } = rig();
    const first = patch("f1");
    const c1 = await store.candidate("checkout", base, base, first);
    await engine.submit({ requestId: "r6a", goal: "checkout", base, change: first, actor: who.ana, why: "f1", inputs: evidence(who.runner, c1, 90) });

    // Evidence about base + f2, but it would land on c1 + f2: unknown, not a rejection of the base.
    const second = patch("f2");
    const stale = await store.candidate("checkout", base, base, second);
    const preview = await engine.check({ requestId: "r6b", goal: "checkout", base, change: second, actor: who.ana, why: "f2", inputs: evidence(who.runner, stale, 90) });
    assert.equal(preview.verdict, "unknown");
    assert.match(preview.rejectedInputs[0]!.reason, /not this change/);

    const carried = await store.candidate("checkout", c1, base, second);
    const ok = (await engine.submit({ requestId: "r6c", goal: "checkout", base, change: second, actor: who.ana, why: "f2", inputs: evidence(who.runner, carried, 90) })) as Landed;
    assert.equal(ok.kind, "land");
    assert.deepEqual(Object.keys(store.files("checkout", ok.head)!).sort(), ["src/f1.ts", "src/f2.ts", "src/index.ts"]);

    const edit = (text: string): Patch => ({ files: { "src/f1.ts": text } });
    const clash = (await engine.submit({ requestId: "r6d", goal: "checkout", base, change: edit("other"), actor: who.ana, why: "clash" })) as Rejected;
    assert.equal(clash.kind, "reject");
    assert.match(clash.reasons[0]!, /src\/f1.ts changed on checkout/);
    assert.equal((await engine.records("checkout")).at(-1)!.kind, "reject", "the conflict is recorded");
    assert.equal(await store.head("checkout"), ok.head);
  });

  it("lands work only in a goal's own workspace [goal.unit#workspace]", async () => {
    const { who, store, base, engine } = rig();
    assert.deepEqual((await engine.read("checkout")).workspace, { name: "checkout", head: base });
    const change = patch("w");
    const candidate = await store.candidate("checkout", base, base, change);
    assert.equal((await engine.submit({ requestId: "w1", goal: "checkout", base, change, actor: who.ana, why: "w", inputs: evidence(who.runner, candidate, 90) })).kind, "land");
    assert.equal(await store.head("checkout"), candidate, "the land moved the workspace");

    await assert.rejects(engine.submit({ requestId: "w2", goal: "coverage", base, change, actor: who.ana, why: "w" }), /goal "coverage" has no workspace to land in/);
    await assert.rejects(engine.observe({ goal: "coverage", requestId: "w3", actor: who.ana, why: "w" }), /has no workspace to observe/);
    const policy = await engine.read("coverage");
    assert.equal(policy.workspace, undefined);
    assert.equal(policy.certification, "none");
  });

  it("checks a change spanning goals against the union of their holds and records it on every target [submit#multi-goal]", async () => {
    const { who, store, base, engine } = twoTargets();
    const change = patch("both");
    const candidate = await store.candidate("checkout", base, base, change);
    const s = { goal: ["checkout", "payments"], base, change, actor: who.builder, onBehalfOf: "op:ana", why: "both" };

    // 82 clears payments' inherited min 80 but not checkout's min 85: the union binds.
    const low = await engine.check({ ...s, requestId: "m0", inputs: evidence(who.runner, candidate, 82) });
    assert.equal(low.verdict, "fail");
    assert.deepEqual(low.blocks.map((b) => b.split(":")[0]), ["coverage"]);
    assert.equal(low.results.filter((r) => r.goal === "base").length, 1, "an obligation both share is checked once");

    const out = (await engine.submit({ ...s, requestId: "m1", inputs: evidence(who.runner, candidate, 90) })) as Landed;
    assert.equal(out.kind, "land");
    assert.deepEqual(out.records.map((r) => [r.goal, r.requestId, r.head]), [["checkout", "m1", candidate], ["payments", "m1", candidate]]);
    for (const id of ["checkout", "payments"]) {
      assert.equal((await engine.read(id)).certification, "certified");
      assert.deepEqual(verifyChain(await engine.records(id), who.keys.verify), { ok: true });
    }
  });

  it("re-measures from a fresh snapshot when another writer moves the head, never reusing a verdict [submit#retry-concurrent]", async () => {
    /** Another writer lands just before each of the next `races` lands; each is an empty commit's worth of change. */
    class Racing extends MemoryStore {
      races = 0;
      override async write(writes: Write[]): Promise<void> {
        if (this.races > 0 && writes.some((w) => w.op === "land")) {
          this.races--;
          this.seed("checkout", { ...this.files("checkout", (await this.head("checkout"))!)!, [`src/other${this.races}.ts`]: "x\n" });
        }
        return super.write(writes);
      }
    }
    const setup = (races: number) => {
      const store = new Racing();
      const { who, base, engine } = over(store);
      store.races = races;
      const files = { "src/index.ts": "export const v = 1;\n" };
      const first = hashOf({ ...files, "src/mine.ts": "export const mine = true;\n" });
      const moved = hashOf({ ...files, "src/other0.ts": "x\n", "src/mine.ts": "export const mine = true;\n" });
      return { who, store, engine, first, moved, s: { goal: "checkout", base, change: patch("mine"), actor: who.ana, why: "mine" } };
    };

    {
      const { who, store, engine, first, moved, s } = setup(1);
      const out = (await engine.submit({ ...s, requestId: "c1", inputs: [...evidence(who.runner, first, 90), ...evidence(who.runner, moved, 90)] })) as Landed;
      assert.equal(out.kind, "land");
      assert.equal(out.head, moved, "carried onto the head that moved");
      assert.equal(await store.head("checkout"), moved);
    }
    {
      const { who, store, engine, first, s } = setup(1);
      const out = (await engine.submit({ ...s, requestId: "c2", inputs: evidence(who.runner, first, 90) })) as Rejected;
      assert.equal(out.kind, "reject", "the first attempt's pass was about a candidate that no longer exists");
      assert.ok(out.reasons.every((r) => /unknown/.test(r) && /not this change/.test(r)));
      assert.notEqual(await store.head("checkout"), first);
    }
    {
      const { who, store, engine, s } = setup(5);
      // Evidence for the state each attempt will measure, so only the moving head stops it.
      const mine = { "src/mine.ts": "export const mine = true;\n" };
      const files = (...others: number[]) => ({ "src/index.ts": "export const v = 1;\n", ...Object.fromEntries(others.map((n) => [`src/other${n}.ts`, "x\n"])), ...mine });
      const inputs = [files(), files(4), files(4, 3)].flatMap((f) => evidence(who.runner, hashOf(f), 90));
      await assert.rejects(engine.submit({ ...s, requestId: "c3", inputs }), (e: Error) => e instanceof Contention && /kept moving/.test(e.message));
      assert.deepEqual(await engine.records("checkout"), [], "an exhausted retry writes nothing");
      assert.equal(store.races, 2, "three attempts, then it stops");
    }
  });

  it("writes claims, checkpoints, observations and judgments as their own calls through the same signed path [submit#side-calls]", async () => {
    const { who, store, base, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "side", actor: who.ana, estimate: "1h", expects: "x", why: "plan" });
    await engine.checkpoint({ goal: "checkout", scope: "side", actor: who.ana, head: "wip", why: "half way" });
    const change = patch("side");
    const candidate = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "s1", goal: "checkout", base, change, actor: who.ana, scope: "side", why: "land", inputs: evidence(who.runner, candidate, 90) });
    await engine.observe({ goal: "checkout", requestId: "s2", actor: who.ana, why: "look again", inputs: evidence(who.runner, candidate, 90) });
    await engine.judge({ goal: "tests.trustworthy", requestId: "s3", subject: candidate, score: 3, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "w" });

    const records = [...(await engine.records("checkout")), ...(await engine.records("tests.trustworthy"))];
    assert.deepEqual(records.map((r) => r.kind), ["claim", "checkpoint", "land", "observe", "judgment"]);
    for (const r of records) {
      assert.equal(r.engine, who.engine.id, `${r.kind} is co-signed by the engine`);
      assert.ok(verify(r, who.keys.verify), `${r.kind} verifies`);
    }
    assert.deepEqual(verifyChain(await engine.records("checkout"), who.keys.verify), { ok: true });
  });

  it("checks a change against the goals in force before it, and new goals only after a reload [submit#no-self-grading]", async () => {
    const { who, store, base, engine } = rig();
    const loosen: Patch = { files: { "goals/coverage.ts": "hold: { min: 80 }" } };
    const candidate = await store.candidate("checkout", base, base, loosen);
    const s = { goal: "checkout", base, change: loosen, actor: who.ana, why: "loosen", inputs: evidence(who.runner, candidate, 82) };
    const out = await engine.submit({ ...s, requestId: "r14" });
    assert.equal(out.kind, "reject", "the old bound applies to the change that would weaken it");

    engine.reload(chain({ coverageMin: 80 }));
    assert.equal((await engine.submit({ ...s, requestId: "r14b" })).kind, "land", "once reloaded, the new bound applies to later submits");
  });

  it("makes a land's expectation the next review until it is observed, and invents none [submit#expectation]", async () => {
    const { who, time, store, base, engine } = rig();
    const change = patch("k");
    const candidate = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "r21", goal: "checkout", base, change, actor: who.ana, why: "k", inputs: evidence(who.runner, candidate, 90), expect: { outcome: "p95 drops", observableBy: "2026-11-03T00:00:00.000Z" } });
    assert.deepEqual((await engine.read("checkout")).nextReview, { at: "2026-11-03T00:00:00.000Z" });
    assert.deepEqual((await engine.due()).due, []);
    time.tick(49);
    assert.ok((await engine.read("checkout")).due);
    assert.deepEqual((await engine.due()).due.map((g) => g.id), ["checkout"]);

    await engine.observe({ goal: "checkout", requestId: "o3", actor: who.ana, why: "p95 did drop", inputs: evidence(who.runner, candidate, 90) });
    const view = await engine.read("checkout");
    assert.deepEqual(view.nextReview, { at: "2026-12-01T00:00:00.000Z" }, "the goal file's review stands again");
    assert.equal(view.due, false);

    const plain = patch("k2");
    const c2 = await store.candidate("checkout", candidate, candidate, plain);
    const out = (await engine.submit({ requestId: "r22", goal: "checkout", base: candidate, change: plain, actor: who.ana, why: "k2", inputs: evidence(who.runner, c2, 90) })) as Landed;
    assert.equal(out.records[0]!.expect, undefined);
    assert.equal(out.records[0]!.review, undefined, "no expectation, none invented");
    assert.deepEqual((await engine.read("checkout")).nextReview, { at: "2026-12-01T00:00:00.000Z" });
  });
});

describe("goal sets", () => {
  it("says what a proposed goal set would loosen, before it is in force [graph#lockfile]", () => {
    const { engine } = rig(chain({ coverageMin: 90 }));
    assert.deepEqual(engine.loosenings(chain({ coverageMin: 95 })), [], "tightening loosens nothing");
    assert.deepEqual(engine.loosenings(chain({ coverageMin: 85 })), [{ goal: "checkout", loosened: [{ measure: "artifact:coverage.changed@2 %", from: { min: 90 }, to: { min: 85 } }] }]);
    assert.deepEqual(engine.resolve("checkout").obligations.find((o) => o.measure.startsWith(COVERAGE.from))!.bound, { min: 90 }, "the goals in force are unchanged");
  });
});

describe("acceptance entries", () => {
  it("gate only through a hold on the demonstrated measure [goal.unit#demonstrated]", async () => {
    const entries = { lands: "A change lands.", rejects: "A failing change is rejected." };
    const spec = (hold: boolean) => goal({ id: "spec", statement: "The service behaves.", owner: "op:ana", acceptance: entries, ...(hold ? { hold: { max: 0 }, measure: demonstrated } : {}), ...review });
    const goals = (hold: boolean) => [...chain().map((g) => (g.id === "checkout" ? { ...g, governedBy: [...g.governedBy, "spec"] } : g)), spec(hold)];
    const submitFor = async (hold: boolean, demonstrates?: string[]) => {
      const { who, store, base, engine } = rig(goals(hold));
      const change = patch("c");
      const candidate = await store.candidate("checkout", base, base, change);
      const inputs = [...evidence(who.runner, candidate, 90), ...(demonstrates ? [attest(who.runner, { name: acceptanceInput("spec"), subject: candidate, content: { demonstrated: demonstrates } })] : [])];
      return engine.submit({ requestId: "r", goal: "checkout", base, change, actor: who.ana, why: "c", inputs });
    };
    assert.equal((await submitFor(false)).kind, "land", "entries alone guide; nothing reads them");
    const unshown = (await submitFor(true)) as Rejected;
    assert.equal(unshown.kind, "reject");
    const spec1 = (o: Rejected) => o.records[0]!.results.find((r) => r.goal === "spec")!;
    assert.equal(spec1(unshown).verdict, "unknown");
    assert.equal(spec1((await submitFor(true, ["lands"])) as Rejected).value, 1);
    assert.equal((await submitFor(true, ["lands", "rejects"])).kind, "land");
  });
});

describe("break-glass and repairs", () => {
  it("lets a named person, never an agent, land a failing change by naming exactly the holds it bypasses [submit#break-glass]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("h");
    const candidate = await store.candidate("checkout", base, base, change);
    const inputs = evidence(who.runner, candidate, 60);
    const override = { holds: ["coverage"], reason: "hotfix for outage INC-7" };

    const request = { requestId: "r9", goal: "checkout", base, change, actor: who.ana, why: "h", inputs, override };
    const before = { records: await engine.records("checkout"), claims: await store.claimed("checkout") };
    const invalid = await engine.check({ ...request, override: { holds: ["base"], reason: "x" } });
    assert.equal(invalid.verdict, "fail");
    assert.equal(invalid.overrideEligibility!.eligible, false);
    assert.match(invalid.overrideEligibility!.reasons[0]!, /missing coverage/);
    const preview = await engine.check(request);
    assert.equal(preview.verdict, "fail");
    assert.deepEqual(preview.overrideEligibility, { eligible: true, reasons: [] });
    assert.equal(await store.head("checkout"), base);
    assert.deepEqual(await engine.records("checkout"), before.records);
    assert.deepEqual(await store.claimed("checkout"), before.claims);

    await assert.rejects(engine.submit({ requestId: "r9", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", why: "h", inputs, override }), /only a named person can break glass/);
    await assert.rejects(engine.submit({ requestId: "r9", goal: "checkout", base, change, actor: who.ana, why: "h", inputs, override: { holds: ["base"], reason: "x" } }), /must name every failing hold; missing coverage/);
    await assert.rejects(engine.submit({ requestId: "r9", goal: "checkout", base, change, actor: who.ana, why: "h", inputs, override: { holds: ["coverage", "base"], reason: "x" } }), /names base, which is not failing/);
    assert.equal(await store.head("checkout"), base);

    const out = (await engine.submit({ requestId: "r9", goal: "checkout", base, change, actor: who.ana, why: "h", inputs, override })) as Landed;
    assert.equal(out.kind, "override");
    assert.equal(out.head, candidate);
    const record = out.records[0]!;
    assert.equal(record.kind, "override");
    assert.equal(record.results.find((r) => r.goal === "coverage")!.verdict, "fail", "the failing result stays failed");
    assert.equal(record.override!.reason, "hotfix for outage INC-7");
    assert.equal(record.override!.expires, "2026-11-04T00:00:00.000Z", "72 hours by default");
    assert.equal(out.repair!.owner, "op:ana");
    assert.deepEqual(out.repair!.serves, ["coverage"]);
    assert.equal(record.override!.repair, out.repair!.id);

    // Inside the window: ordinary work still lands only under its holds.
    const c2 = await store.candidate("checkout", candidate, candidate, patch("h2"));
    const more = await engine.submit({ requestId: "r10", goal: "checkout", base: candidate, change: patch("h2"), actor: who.ana, why: "more", inputs: evidence(who.runner, c2, 70) });
    assert.equal(more.kind, "reject", "only the override bypassed the hold");
  });

  it("accepts only repairs past expiry, checks them under every hold, and resolves the override when they pass [submit#repair-only]", async () => {
    const { who, store, engine, head, repair } = await expiredOverride();
    const frozen = (await engine.submit({ requestId: "r11", goal: "checkout", base: head, change: patch("h3"), actor: who.ana, why: "feature" })) as Rejected;
    assert.match(frozen.reasons[0]!, /accepts only repairs/);
    assert.ok((await engine.read("checkout")).overrides.frozen);

    const weak = patch("weak");
    const cw = await store.candidate("checkout", head, head, weak);
    const short = (await engine.submit({ requestId: "r12a", goal: "checkout", base: head, change: weak, actor: who.ana, serves: [repair], why: "not enough", inputs: evidence(who.runner, cw, 70) })) as Rejected;
    assert.equal(short.kind, "reject", "a repair is checked under the bypassed hold too");
    assert.match(short.reasons[0]!, /^coverage:/);

    const fix = patch("tests");
    const c3 = await store.candidate("checkout", head, head, fix);
    const repaired = (await engine.submit({ requestId: "r12", goal: "checkout", base: head, change: fix, actor: who.ana, serves: [repair], why: "restore coverage", inputs: evidence(who.runner, c3, 92) })) as Landed;
    assert.equal(repaired.kind, "land");
    const view = await engine.read("checkout");
    assert.deepEqual(view.overrides, { open: [], frozen: false });
    assert.equal(view.certification, "certified");
  });

  it("refuses a repair that would break glass again [submit#no-second-bypass]", async () => {
    const { who, store, engine, head, repair } = await expiredOverride();
    const change = patch("still-uncovered");
    const candidate = await store.candidate("checkout", head, head, change);
    const out = (await engine.submit({ requestId: "o2", goal: "checkout", base: head, change, actor: who.ana, serves: [repair], why: "repair?", inputs: evidence(who.runner, candidate, 60), override: { holds: ["coverage"], reason: "again" } })) as Rejected;
    assert.equal(out.kind, "reject");
    assert.ok(out.reasons.includes("checkout: a repair must pass every hold; it cannot break glass again"));
    assert.equal(await store.head("checkout"), head, "nothing landed");
    assert.equal((await engine.read("checkout")).overrides.open.length, 1);
  });

  it("previews submit's eligibility, with expiry, freeze and claim authority, writing nothing [submit#check-preview]", async () => {
    const { who, store, engine, head, repair } = await expiredOverride();
    await engine.claim({ goal: "checkout", scope: "theirs", actor: who.bo, estimate: "1h", expects: "x", why: "bo's work" });
    const before = { records: (await engine.records("checkout")).length, claims: await store.claimed("checkout") };
    const change = patch("p");
    const candidate = await store.candidate("checkout", head, head, change);
    const passing = evidence(who.runner, candidate, 92);
    const cases = [
      { requestId: "p1", why: "a feature while frozen", inputs: passing, block: "checkout: accepts only repairs until its expired override is resolved" },
      { requestId: "p2", why: "repair breaking glass", serves: [repair], inputs: evidence(who.runner, candidate, 60), override: { holds: ["coverage"], reason: "again" }, block: "checkout: a repair must pass every hold; it cannot break glass again" },
      { requestId: "p3", why: "bo's claim", serves: [repair], scope: "theirs", inputs: passing, block: "checkout/theirs: held by op:bo" },
    ];
    for (const { block, ...c } of cases) {
      const s = { goal: "checkout", base: head, change, actor: who.ana, ...c };
      const preview = await engine.check(s);
      assert.equal(preview.verdict, "fail", "a passing measure verdict alone does not permit landing");
      assert.ok(preview.blocks.some((b) => b.startsWith(block)), `${c.requestId}: ${preview.blocks.join("; ")}`);
      assert.equal((await engine.records("checkout")).length, before.records, "check writes no record");
      assert.equal(await store.head("checkout"), head, "and moves no ref");
      assert.deepEqual(await store.claimed("checkout"), before.claims);
      const out = (await engine.submit(s)) as Rejected;
      assert.equal(out.kind, "reject");
      assert.ok(out.reasons.some((r) => r.startsWith(block)), "submit does what check said");
      before.records++;
    }
    assert.deepEqual((await engine.check({ goal: "checkout", base: head, change, actor: who.ana, requestId: "p4", why: "a feature", inputs: passing })).frozen, ["checkout"], "the preview names the frozen goal");
  });

  it("refuses to serve a goal that is neither in force nor an override's repair, writing nothing [submit#serves-in-force]", async () => {
    const { who, store, engine, head, repair } = await expiredOverride();
    const change = patch("fix");
    const candidate = await store.candidate("checkout", head, head, change);
    const s = { requestId: "o3", goal: "checkout", base: head, change, actor: who.ana, why: "fix", inputs: evidence(who.runner, candidate, 92) };
    const before = (await engine.records("checkout")).length;

    await assert.rejects(engine.check({ ...s, serves: ["checkout.repair.made-up"] }), /"checkout.repair.made-up", which is neither a goal in force nor the repair goal/);
    await assert.rejects(engine.submit({ ...s, serves: ["coverage", "no-such-goal"] }), /"no-such-goal"/);
    assert.equal((await engine.records("checkout")).length, before, "a malformed request writes nothing");

    assert.equal((await engine.submit({ ...s, serves: [repair] })).kind, "land", "the override's own repair goal is real before it is adopted");
    assert.equal((await engine.submit({ ...s, serves: [repair] })).kind, "land", "and stays real once resolved, so a retry returns its outcome");
  });

  it("lands a repair while the target and health signals are still off, since only holds gate [submit#repairs-unblocked]", async () => {
    const { who, store, engine, head, repair } = await expiredOverride();
    const before = await engine.signals("coverage");
    assert.ok(before.quantity!.gap! > 0, "coverage is short of its target");
    assert.equal(before.friction.overrides.open, 1);

    const change = patch("partial-fix");
    const candidate = await store.candidate("checkout", head, head, change);
    const s = { requestId: "o4", goal: "checkout", base: head, change, actor: who.ana, serves: [repair], why: "restore the hold, not yet the target", inputs: evidence(who.runner, candidate, 86) };
    assert.equal((await engine.check(s)).verdict, "pass");
    assert.equal((await engine.submit(s)).kind, "land");

    const after = await engine.signals("coverage");
    assert.ok(after.quantity!.gap! > 0, "the target is still open");
    assert.equal(after.friction.overrides.open, 0);
  });

  it("resolves an expired override when an observe shows the bypassed holds passing [submit#repair-only]", async () => {
    const { who, engine, head } = await expiredOverride();
    assert.ok((await engine.read("checkout")).overrides.frozen);
    await engine.observe({ goal: "checkout", requestId: "obs", actor: who.ana, inputs: evidence(who.runner, head, 60), why: "still short" });
    assert.ok((await engine.read("checkout")).overrides.frozen, "an observe with the hold still failing resolves nothing");
    await engine.observe({ goal: "checkout", requestId: "obs2", actor: who.ana, inputs: evidence(who.runner, head, 92), why: "tests restored elsewhere" });
    assert.deepEqual((await engine.read("checkout")).overrides, { open: [], frozen: false });
  });
});

describe("records", () => {
  it("names prev, kind, request, goal, head, lock, actor, accountable person, engine, serves, why, inputs, results and signatures [records#shape]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("a");
    const candidate = await store.candidate("checkout", base, base, change);
    const inputs = evidence(who.runner, candidate, 91);
    const out = (await engine.submit({ requestId: "r1", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", serves: ["coverage"], why: "add a", inputs })) as Landed;
    const r = out.records[0]!;
    assert.equal(r.prev, null);
    assert.equal(r.kind, "land");
    assert.equal(r.requestId, "r1");
    assert.equal(r.goal, "checkout");
    assert.equal(r.head, candidate);
    assert.equal(r.lock, engine.resolve("checkout").lock);
    assert.equal(r.actor, "agent:builder@model/prompt");
    assert.equal(r.onBehalfOf, "op:ana");
    assert.equal(r.engine, "engine:test");
    assert.deepEqual(r.serves, ["coverage"]);
    assert.equal(r.why, "add a");
    assert.deepEqual(r.inputs, inputs.map(attestationId).sort());
    assert.equal(r.results.length, 2);
    assert.ok(r.signature && r.cosign);

    const change2 = patch("b");
    const c2 = await store.candidate("checkout", candidate, candidate, change2);
    const next = ((await engine.submit({ requestId: "r2", goal: "checkout", base: candidate, change: change2, actor: who.ana, why: "b", inputs: evidence(who.runner, c2, 91) })) as Landed).records[0]!;
    assert.equal(next.prev, recordHash(r), "the chain is the ledger");
  });

  it("is signed by its actor and co-signed by the engine, each against a key bound to that identity [records#signing]", async () => {
    const { who, store, base, engine } = rig();
    const session = ed25519Signer("agent:session@model/prompt");
    who.keys.add(session.signer.id, session.publicKey);
    const change = patch("s");
    const candidate = await store.candidate("checkout", base, base, change);
    const r = ((await engine.submit({ requestId: "g1", goal: "checkout", base, change, actor: session.signer, onBehalfOf: "op:ana", why: "s", inputs: evidence(who.runner, candidate, 90) })) as Landed).records[0]!;
    const hash = recordHash(r);
    assert.ok(who.keys.verify(r.actor, hash, r.signature), "the actor's signature");
    assert.ok(who.keys.verify(r.engine, hash, r.cosign), "the engine's co-signature");
    assert.equal(who.keys.verify(r.actor, hash, r.cosign), false, "each signature is bound to its own identity");

    const rogue = ed25519Signer("agent:rogue@model/prompt").signer; // a key the ring does not hold
    const change2 = patch("r");
    const c2 = await store.candidate("checkout", candidate, candidate, change2);
    await assert.rejects(engine.submit({ requestId: "g2", goal: "checkout", base: candidate, change: change2, actor: rogue, onBehalfOf: "op:ana", why: "r", inputs: evidence(who.runner, c2, 90) }), /no trusted key for agent:rogue/);
    assert.equal(await store.head("checkout"), candidate);
  });

  it("requires an agent to act on behalf of a person the operator trusts [records#trust-ring]", async () => {
    const { who, base, engine } = rig();
    await assert.rejects(engine.submit({ requestId: "r5", goal: "checkout", base, change: patch("e"), actor: who.builder, why: "e" }), /on behalf of a named person/);
    await assert.rejects(engine.submit({ requestId: "r5", goal: "checkout", base, change: patch("e"), actor: who.builder, onBehalfOf: "agent:other", why: "e" }), /not a person/);
    await assert.rejects(engine.submit({ requestId: "r5", goal: "checkout", base, change: patch("e"), actor: who.builder, onBehalfOf: "runner:ci", why: "e" }), /not a person/);
    await assert.rejects(engine.submit({ requestId: "r5", goal: "checkout", base, change: patch("e"), actor: who.builder, onBehalfOf: "op:nobody", why: "e" }), /not a person the operator trusts/);
    await assert.rejects(engine.claim({ goal: "checkout", scope: "s", actor: who.builder, onBehalfOf: "op:nobody", estimate: "1h", expects: "x", why: "y" }), /not a person the operator trusts/);
    assert.deepEqual(await engine.records("checkout"), []);
  });

  it("detects missing, reordered, duplicated and altered records in a chain [records#chain-verified]", async () => {
    const { who, store, base, engine } = rig();
    let head = base;
    for (const id of ["v1", "v2", "v3"]) {
      const change = patch(id);
      const candidate = await store.candidate("checkout", head, head, change);
      head = ((await engine.submit({ requestId: id, goal: "checkout", base: head, change, actor: who.ana, why: id, inputs: evidence(who.runner, candidate, 90) })) as Landed).head;
    }
    const records = await engine.records("checkout");
    const check = (rs: Record[]) => verifyChain(rs, who.keys.verify);
    assert.deepEqual(check(records), { ok: true });
    assert.equal(check([records[0]!, records[2]!]).ok, false, "missing");
    assert.equal(check([records[1]!, records[0]!, records[2]!]).ok, false, "reordered");
    assert.equal(check([records[0]!, records[1]!, records[1]!, records[2]!]).ok, false, "duplicated");
    assert.equal(check([records[0]!, { ...records[1]!, why: "edited" }, records[2]!]).ok, false, "altered");
  });

  it("believes nothing it reads until the chain verifies, and makes a broken chain an error, never a view [records#verify-on-read]", async () => {
    class Tampered extends MemoryStore {
      edit: ((records: Record[]) => Record[]) | null = null;
      override async records(goal: string): Promise<Record[]> {
        const records = await super.records(goal);
        return this.edit ? this.edit(records) : records;
      }
    }
    const { who, store, base, engine } = over(new Tampered());
    const change = patch("t");
    const candidate = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "r0", goal: "checkout", base, change, actor: who.ana, why: "t", inputs: evidence(who.runner, candidate, 90) });
    await engine.observe({ goal: "checkout", requestId: "o0", actor: who.ana, why: "again", inputs: evidence(who.runner, candidate, 90) });
    assert.equal((await engine.read("checkout")).certification, "certified");

    const fresh = () => new Engine<Patch>({ goals: chain(), store, signer: who.engine, trust: who.keys, now: clock().now });
    store.edit = (rs) => rs.map((r) => ({ ...r, why: "edited after the fact" }));
    await assert.rejects(fresh().read("checkout"), (e: Error) => e instanceof ChainError && /signature not verified/.test(e.message));
    store.edit = (rs) => rs.slice(1);
    await assert.rejects(fresh().read("checkout"), (e: Error) => e instanceof ChainError && /does not link/.test(e.message));
    store.edit = null;
    assert.equal((await fresh().read("checkout")).certification, "certified");
  });

  it("reads and verifies only what is new once a chain is verified, and refuses a chain that no longer extends it [records#verify-on-read]", async () => {
    class Counting extends MemoryStore {
      read = 0;
      rewrite = false;
      /** A rewrite drops the newest record: the tip moves to one the reader never saw lead anywhere new. */
      override async records(goal: string, after?: string): Promise<Record[]> {
        const records = this.rewrite ? (await super.records(goal)).slice(0, -1) : await super.records(goal, after);
        this.read += records.length;
        return records;
      }
      override async recordHead(goal: string): Promise<string | null> {
        if (!this.rewrite) return super.recordHead(goal);
        const last = (await super.records(goal)).at(-2);
        return last ? recordHash(last) : null;
      }
    }
    const { who, store, base, engine } = over(new Counting());
    let head = base;
    for (let i = 0; i < 30; i++) {
      const change = patch(`n${i}`);
      const candidate = await store.candidate("checkout", head, head, change);
      head = ((await engine.submit({ requestId: `n${i}`, goal: "checkout", base: head, change, actor: who.ana, why: "n", inputs: evidence(who.runner, candidate, 90) })) as Landed).head;
    }
    assert.equal((await engine.records("checkout")).length, 30);
    assert.ok(store.read <= 30, `each record is read once, not once per land: read ${store.read}`);

    store.rewrite = true; // history replaced under a reader that already believed it
    await assert.rejects(engine.submit({ requestId: "after", goal: "checkout", base: head, change: patch("after"), actor: who.ana, why: "x" }), (e: Error) => e instanceof ChainError);
  });

  it("certifies a head whose passing record matches today's lock; a tightened bound makes it stale until an observe [records#certified]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("i");
    const candidate = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "r13", goal: "checkout", base, change, actor: who.ana, why: "i", inputs: evidence(who.runner, candidate, 91) });
    const certified = await engine.read("checkout");
    assert.equal(certified.certification, "certified");
    assert.equal(certified.lastLand!.lock, certified.lock);

    engine.reload(chain({ coverageMin: 90 })); // steering landed elsewhere; new rules apply from here on
    assert.equal((await engine.read("checkout")).certification, "stale");

    await engine.observe({ goal: "checkout", requestId: "o1", actor: who.ana, why: "re-check under the new bound", inputs: evidence(who.runner, candidate, 91) });
    assert.equal((await engine.read("checkout")).certification, "certified");
    assert.equal(await store.head("checkout"), candidate, "without inventing a change");
  });

  it("calls a head failing, overridden or uncertified by what its record says [records#states]", async () => {
    {
      const { who, store, base, engine } = rig();
      assert.equal((await engine.read("checkout")).certification, "uncertified", "no record at this head");
      const change = patch("i");
      const candidate = await store.candidate("checkout", base, base, change);
      await engine.submit({ requestId: "s1", goal: "checkout", base, change, actor: who.ana, why: "i", inputs: evidence(who.runner, candidate, 91) });
      engine.reload(chain({ coverageMin: 93 }));
      await engine.observe({ goal: "checkout", requestId: "s2", actor: who.ana, why: "re-check", inputs: evidence(who.runner, candidate, 91) });
      assert.equal((await engine.read("checkout")).certification, "failing", "its record at today's lock fails");
    }
    {
      const { who, store, base, engine } = rig();
      const change = patch("h");
      const candidate = await store.candidate("checkout", base, base, change);
      await engine.submit({ requestId: "s3", goal: "checkout", base, change, actor: who.ana, why: "h", inputs: evidence(who.runner, candidate, 60), override: { holds: ["coverage"], reason: "INC" } });
      assert.equal((await engine.read("checkout")).certification, "overridden", "landed by an unresolved override");
    }
  });

  it("answers who did what, for whom, under which lock and why, from the chains alone [records#audit]", async () => {
    const { who, store, base, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "audited", actor: who.builder, onBehalfOf: "op:ana", estimate: "1h", expects: "x", why: "plan it" });
    const low = patch("low");
    await engine.submit({ requestId: "a1", goal: "checkout", base, change: low, actor: who.bo, why: "try it", inputs: evidence(who.runner, await store.candidate("checkout", base, base, low), 70) });
    const change = patch("audited");
    const candidate = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "a2", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", scope: "audited", why: "land it", inputs: evidence(who.runner, candidate, 90) });

    // A policy's trail reaches the workspaces it governs.
    const trail = await engine.recordsFor("coverage");
    const lock = engine.resolve("checkout").lock;
    assert.deepEqual(trail.filter((r) => r.onBehalfOf === "op:ana").map((r) => [r.kind, r.goal, r.actor, r.why, r.lock === lock]), [
      ["claim", "checkout", who.builder.id, "plan it", true],
      ["land", "checkout", who.builder.id, "land it", true],
    ]);
    assert.deepEqual(trail.filter((r) => r.kind === "reject").map((r) => [r.actor, r.onBehalfOf, r.results.find((x) => x.verdict === "fail")!.goal]), [["op:bo", "op:bo", "coverage"]]);
  });

  it("carries every block a reject reported, including those no measure produced, for a replay to return [records#reject-blocks]", async () => {
    const { who, store, base, engine } = rig();
    const edit = (text: string): Patch => ({ files: { "src/index.ts": text } });
    const c1 = await store.candidate("checkout", base, base, edit("one"));
    await engine.submit({ requestId: "r7a", goal: "checkout", base, change: edit("one"), actor: who.ana, why: "1", inputs: evidence(who.runner, c1, 90) });
    const out = (await engine.submit({ requestId: "r7b", goal: "checkout", base, change: edit("two"), actor: who.ana, why: "2" })) as Rejected;
    assert.match(out.reasons[0]!, /src\/index.ts changed on checkout/);
    assert.deepEqual(out.records[0]!.results, [], "no measure produced this block");
    assert.deepEqual(out.records[0]!.reasons, out.reasons, "the record carries it");
    const again = (await engine.submit({ requestId: "r7b", goal: "checkout", base, change: edit("two"), actor: who.ana, why: "2" })) as Rejected;
    assert.deepEqual(again.reasons, out.reasons, "a replay returns it from the record");
  });
});

describe("stores", () => {
  const body = (prev: string | null, requestId: string, goal = "g"): Unsigned => ({ prev, kind: "observe", head: "head", requestId, goal, lock: "l", actor: "op:ana", onBehalfOf: "op:ana", engine: "engine:test", serves: [], why: "", inputs: [], results: [], at: "2026-11-01T00:00:00.000Z" });

  it("keeps the memory store to the git store's integrity and atomicity [git.truth#memory-store]", async () => {
    const store = new MemoryStore();
    const { ana, engine, runner } = actors();
    const main = store.seed("main", { "a.ts": "a\n" });
    const record = sign(body(null, "atomic"), ana, engine);
    const other = sign(body(null, "other", "g2"), ana, engine);
    const input = attest(runner, { name: "artifact:x", subject: main, content: { x: 1 } });

    await assert.rejects(store.write([
      { op: "append", goal: "g", record, inputs: [input] },
      { op: "append", goal: "g2", record: other },
      { op: "land", workspace: "main", candidate: main, expectHead: "f".repeat(64) },
    ]), Contention);
    assert.equal(await store.recordHead("g"), null);
    assert.equal(await store.recordHead("g2"), null);
    assert.equal(await store.input(attestationId(input)), null);
    assert.equal(await store.head("main"), main);

    const second = sign(body(recordHash(record), "second"), ana, engine);
    await assert.rejects(store.write([{ op: "append", goal: "g", record }, { op: "append", goal: "g", record: second }]), /one append per chain/);
    assert.equal(await store.recordHead("g"), null);

    const rival = sign(body(null, "rival"), ana, engine);
    const outcomes = await Promise.allSettled([store.write([{ op: "append", goal: "g", record }]), store.write([{ op: "append", goal: "g", record: rival }])]);
    assert.deepEqual(outcomes.map((o) => o.status).sort(), ["fulfilled", "rejected"], "competing writes from one tip have one winner");
    assert.equal((await store.records("g")).length, 1);
  });

  it("keeps admitted inputs by hash in the same write as the record that read them [git.truth#inputs-kept]", async () => {
    const { who, store, base, engine } = over(new Flaky());
    const change = patch("kept");
    const candidate = await store.candidate("checkout", base, base, change);
    const inputs = evidence(who.runner, candidate, 90);
    store.fail = true;
    await assert.rejects(engine.submit({ requestId: "k1", goal: "checkout", base, change, actor: who.ana, why: "k", inputs }));
    for (const a of inputs) assert.equal(await store.input(attestationId(a)), null, "no record, no input");

    store.fail = false;
    const record = ((await engine.submit({ requestId: "k1", goal: "checkout", base, change, actor: who.ana, why: "k", inputs })) as Landed).records[0]!;
    assert.deepEqual(record.inputs, inputs.map(attestationId).sort());
    for (const a of inputs) assert.deepEqual(await store.input(attestationId(a)), a, "read back by hash");
  });
});

describe("attested inputs", () => {
  it("admits artifacts from a trusted runner, not from the submitting actor or the accountable person [inputs.attested#attesters]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("c");
    const candidate = await store.candidate("checkout", base, base, change);
    const own = (by: typeof who.ana) => [attest(by, { name: COVERAGE.from, subject: candidate, content: { lines: 99 } }), evidence(who.runner, candidate, 99)[1]!];
    const s = { requestId: "r3", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", why: "c" };

    const byActor = await engine.check({ ...s, inputs: own(who.builder) });
    assert.equal(byActor.verdict, "unknown");
    assert.deepEqual(byActor.rejectedInputs.map((p) => p.reason), ["attested by the submitting actor"]);

    const byAccountable = await engine.check({ ...s, inputs: own(who.ana) });
    assert.equal(byAccountable.verdict, "unknown");
    assert.deepEqual(byAccountable.rejectedInputs.map((p) => p.reason), ["attested by the accountable person for the submit"]);

    assert.equal((await engine.check({ ...s, inputs: evidence(who.runner, candidate, 99) })).verdict, "pass", "the runner's word is admitted");
  });

  it("admits the accountable person's own approval [inputs.attested#attesters]", async () => {
    const { who, store, base, engine, sec, from } = approvals();
    const change = patch("own-approval");
    const candidate = await store.candidate("checkout", base, base, change);
    const inputs = [...evidence(who.runner, candidate, 90), attest(sec, { name: from, subject: candidate, content: { approved: true } })];
    const preview = await engine.check({ requestId: "a0", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:sec", why: "sec's own change", inputs });
    assert.deepEqual(preview.rejectedInputs, []);
    assert.equal(preview.results.find((r) => r.goal === "security")!.verdict, "pass");
  });

  it("passes on the verified signature of a named approver, not on a name in the payload [inputs.attested#approver-policy]", async () => {
    const { who, store, base, engine, sec, from } = approvals();
    const change = patch("reviewed");
    const candidate = await store.candidate("checkout", base, base, change);
    const s = { requestId: "a1", goal: "checkout", base, change, actor: who.ana, why: "reviewed" };
    const signoff = (by: typeof sec) => [...evidence(who.runner, candidate, 90), attest(by, { name: from, subject: candidate, content: { approver: "op:sec", approved: true } })];

    const forged = ed25519Signer("op:sec").signer; // claims to be op:sec with a key the ring does not hold
    const preview = await engine.check({ ...s, inputs: signoff(forged) });
    assert.equal(preview.verdict, "unknown");
    assert.match(preview.rejectedInputs[0]!.reason, /signature not verified for op:sec/);

    const misnamed = [...evidence(who.runner, candidate, 90), attest(sec, { name: from, subject: candidate, content: { approver: "op:mallory", approved: true } })];
    assert.equal((await engine.check({ ...s, inputs: misnamed })).verdict, "pass", "the verified signer decides, whatever name the payload carries");

    const out = (await engine.submit({ ...s, inputs: signoff(sec) })) as Landed;
    assert.equal(out.kind, "land");
    assert.equal(out.records[0]!.results.find((r) => r.goal === "security")!.verdict, "pass");
  });

  it("will not take a runner's or another person's approval for the approver's, whatever it says [inputs.attested#no-substitute]", async () => {
    const { who, store, base, engine, from } = approvals();
    const change = patch("unreviewed");
    const candidate = await store.candidate("checkout", base, base, change);
    for (const stand of [who.runner, who.bo]) {
      const inputs = [...evidence(who.runner, candidate, 90), attest(stand, { name: from, subject: candidate, content: { approver: "op:sec", approved: true } })];
      const preview = await engine.check({ requestId: "a2", goal: "checkout", base, change, actor: who.ana, why: "no review", inputs });
      const result = preview.results.find((r) => r.goal === "security")!;
      assert.equal(result.verdict, "unknown", `${stand.id} is not the approver's decision either way`);
      assert.match(result.reason!, new RegExp(`${stand.id} cannot approve; needs one of op:sec`));
      assert.equal((await engine.submit({ requestId: `a2-${stand.id}`, goal: "checkout", base, change, actor: who.ana, why: "no review", inputs })).kind, "reject");
    }
    assert.equal(await store.head("checkout"), base);
  });

  it("admits evidence only about the exact candidate it describes [inputs.attested#bound]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("c");
    const candidate = await store.candidate("checkout", base, base, change);
    const other = await store.candidate("checkout", base, base, patch("other"));
    for (const subject of [base, other]) {
      const preview = await engine.check({ requestId: "b1", goal: "checkout", base, change, actor: who.ana, why: "c", inputs: evidence(who.runner, subject, 99) });
      assert.equal(preview.verdict, "unknown");
      assert.ok(preview.rejectedInputs.every((p) => /not this change/.test(p.reason)));
    }
    assert.equal((await engine.check({ requestId: "b2", goal: "checkout", base, change, actor: who.ana, why: "c", inputs: evidence(who.runner, candidate, 99) })).verdict, "pass");
  });

  it("makes a measure unknown when its input is missing, mismatched or unverifiable [inputs.attested#unknown]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("c");
    const candidate = await store.candidate("checkout", base, base, change);
    const [coverage, licenses] = evidence(who.runner, candidate, 99) as [ReturnType<typeof attest>, ReturnType<typeof attest>];
    const cases = [
      { inputs: [licenses], reason: /no attested input artifact:coverage.changed/ },
      { inputs: [{ ...coverage, content: { lines: 100 } }, licenses], reason: /content does not match its hash/ },
      { inputs: [attest(ed25519Signer("runner:ci").signer, { name: COVERAGE.from, subject: candidate, content: { lines: 99 } }), licenses], reason: /signature not verified for runner:ci/ },
    ];
    for (const c of cases) {
      const preview = await engine.check({ requestId: "u1", goal: "checkout", base, change, actor: who.ana, why: "c", inputs: c.inputs });
      const result = preview.results.find((r) => r.measure.from === COVERAGE.from)!;
      assert.equal(result.verdict, "unknown");
      assert.match(result.reason!, c.reason);
    }
  });

  it("re-runs a recorded verdict from the inputs the store kept and gets the same answer [inputs.attested#replay]", async () => {
    const { who, store, base, engine } = rig();
    const keptByRecord = [];
    let head = base;
    for (const requestId of ["p1", "p2"]) {
      const change = patch(requestId);
      const candidate = await store.candidate("checkout", head, head, change);
      const attestations = evidence(who.runner, candidate, 88);
      const landed = await engine.submit({ requestId, goal: "checkout", base: head, change, actor: who.builder, onBehalfOf: "op:ana", why: "p", inputs: attestations });
      assert.equal(landed.kind, "land");
      keptByRecord.push(attestations);
      head = candidate;
    }

    const records = await engine.records("checkout");
    assert.equal(records.length, 2);
    assert.notDeepEqual(records[0]!.inputs, records[1]!.inputs);
    assert.deepEqual(keptByRecord[0]!.map((a) => a.hash), keptByRecord[1]!.map((a) => a.hash));
    for (const [i, record] of records.entries()) {
      const kept = await Promise.all(record.inputs.map((id) => store.input(id)));
      assert.deepEqual(kept, keptByRecord[i]!.toSorted((a, b) => attestationId(a).localeCompare(attestationId(b))));
      const inputs = new Inputs(kept.map((a) => a!), { subject: record.head!, actor: record.actor, onBehalfOf: record.onBehalfOf, verify: who.keys.verify });
      assert.deepEqual(inputs.rejected, []);
      assert.deepEqual(evaluateAll(engine.resolve("checkout"), inputs), record.results);
    }
  });
});

describe("claims", () => {
  it("names the goal, scope, estimate and expected observation [claims#names]", async () => {
    const { who, engine } = rig();
    const out = await engine.claim({ goal: "checkout", scope: "cart-totals", actor: who.builder, onBehalfOf: "op:ana", estimate: "2h", expects: "cart total rounding bug gone", why: "fix INC-8" });
    assert.ok(out.held);
    const record = (await engine.records("checkout"))[0]!;
    assert.equal(record.kind, "claim");
    assert.equal(record.goal, "checkout");
    assert.deepEqual([record.claim!.scope, record.claim!.estimate, record.claim!.expects], ["cart-totals", "2h", "cart total rounding bug gone"]);
  });

  it("gives a scope to the first claimant, and a losing claim writes nothing [claims#lock]", async () => {
    const { who, engine } = rig();
    assert.ok((await engine.claim({ goal: "checkout", scope: "cart", actor: who.builder, onBehalfOf: "op:ana", estimate: "2h", expects: "x", why: "first" })).held);
    const second = await engine.claim({ goal: "checkout", scope: "cart", actor: who.bo, estimate: "1h", expects: "x", why: "second" });
    assert.equal(second.held, false);
    assert.equal((second as { by: { body: { actor: string } } }).by.body.actor, who.builder.id);
    assert.equal((await engine.records("checkout")).length, 1, "the loser wrote no record");
  });

  it("records checkpoints only from the holder of a live claim [claims#checkpoints]", async () => {
    const { who, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "resume", actor: who.builder, onBehalfOf: "op:ana", estimate: "2h", expects: "x", why: "w" });
    await engine.checkpoint({ goal: "checkout", scope: "resume", actor: who.builder, onBehalfOf: "op:ana", head: "private-branch-state", why: "tests written" });
    await assert.rejects(engine.checkpoint({ goal: "checkout", scope: "resume", actor: who.ana, head: "h", why: "not mine" }), /held by agent:builder/);
    await assert.rejects(engine.checkpoint({ goal: "checkout", scope: "nobody", actor: who.ana, head: "h", why: "no claim" }));

    // Another run resumes from the chain alone.
    const last = (await engine.records("checkout")).filter((r) => r.kind === "checkpoint").at(-1)!;
    assert.deepEqual([last.claim!.scope, last.head, last.why], ["resume", "private-branch-state", "tests written"]);
  });

  it("lets the holder release a live claim and anyone an expired one, keeping its checkpoints and landing nothing [claims#release]", async () => {
    const { who, time, store, base, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "mine", actor: who.ana, estimate: "1h", expects: "x", why: "w" });
    await assert.rejects(engine.release({ goal: "checkout", scope: "mine", actor: who.bo, why: "take over" }), /held by op:ana/);
    const [lock] = await store.claimed("checkout");
    await assert.rejects(store.write([{ op: "release", goal: "checkout", scope: "mine", token: "not-the-token" }]), Contention, "a release checks the ref has not changed");
    assert.deepEqual(await store.claimed("checkout"), [lock]);
    assert.equal(await engine.release({ goal: "checkout", scope: "mine", actor: who.ana, why: "done for now" }), true);
    assert.deepEqual(await store.claimed("checkout"), []);

    await engine.claim({ goal: "checkout", scope: "slow", actor: who.ana, estimate: "1d", expects: "x", ttlHours: 2, why: "w" });
    await engine.checkpoint({ goal: "checkout", scope: "slow", actor: who.ana, head: "wip", why: "half" });
    time.tick(3);
    assert.equal(await engine.release({ goal: "checkout", scope: "slow", actor: who.bo, why: "stalled" }), true);
    assert.deepEqual(await store.claimed("checkout"), []);
    const records = await engine.records("checkout");
    assert.ok(records.some((r) => r.kind === "checkpoint" && r.head === "wip"), "its checkpoints stay");
    assert.deepEqual([records.at(-1)!.claim!.ended, records.at(-1)!.why], ["expired", "stalled"], "how it ended is a field; the reason stays the releaser's");
    assert.equal(await store.head("checkout"), base, "nothing from it landed");
  });

  it("completes and releases the claim a land names [claims#completes]", async () => {
    const { who, store, base, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "cart-totals", actor: who.builder, onBehalfOf: "op:ana", estimate: "2h", expects: "x", why: "w" });
    const change = patch("totals");
    const candidate = await store.candidate("checkout", base, base, change);
    const out = (await engine.submit({ requestId: "r15", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", scope: "cart-totals", why: "fix", inputs: evidence(who.runner, candidate, 90) })) as Landed;
    assert.equal(out.kind, "land");
    assert.equal(out.records[0]!.scope, "cart-totals");
    assert.deepEqual(await store.claimed("checkout"), []);
  });

  it("rejects, and records, a submit under a claim held by another, expired or absent [claims#must-hold]", async () => {
    const { who, time, store, base, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "theirs", actor: who.bo, estimate: "1h", expects: "x", why: "bo's work" });
    await engine.claim({ goal: "checkout", scope: "lapsed", actor: who.ana, estimate: "1h", expects: "x", ttlHours: 1, why: "w" });
    time.tick(2);
    const change = patch("steal");
    const candidate = await store.candidate("checkout", base, base, change);
    const s = { goal: "checkout", base, change, actor: who.ana, why: "w", inputs: evidence(who.runner, candidate, 90) };
    const cases: Array<[string, RegExp]> = [["theirs", /held by op:bo/], ["lapsed", /claim expired/], ["nobody-claimed-this", /no claim to complete/]];
    for (const [scope, reason] of cases) {
      const out = (await engine.submit({ ...s, requestId: `mh-${scope}`, scope })) as Rejected;
      assert.equal(out.kind, "reject");
      assert.match(out.reasons[0]!, reason);
      assert.equal((await engine.records("checkout")).at(-1)!.kind, "reject", "the rejection is recorded");
    }
    assert.equal(await store.head("checkout"), base, "nothing landed");
    assert.equal((await store.claimed("checkout")).length, 2, "neither claim was taken");
  });

  it("ends a claim's authority at expiry even while its ref exists [claims#expiry]", async () => {
    const { who, time, store, base, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "slow", actor: who.ana, estimate: "1h", expects: "x", ttlHours: 2, why: "w" });
    time.tick(2);
    assert.equal((await store.claimed("checkout")).length, 1, "the ref is still there");
    await assert.rejects(engine.checkpoint({ goal: "checkout", scope: "slow", actor: who.ana, head: "h", why: "late" }), /expired/);
    const change = patch("late");
    const candidate = await store.candidate("checkout", base, base, change);
    const s = { goal: "checkout", base, change, actor: who.ana, why: "late", inputs: evidence(who.runner, candidate, 90), scope: "slow" };
    const out = (await engine.submit({ ...s, requestId: "r19" })) as Rejected;
    assert.match(out.reasons[0]!, /claim expired .*release it and claim again/);
    assert.equal(await store.head("checkout"), base);

    assert.equal(await engine.release({ goal: "checkout", scope: "slow", actor: who.ana, why: "rescope" }), true);
    assert.ok((await engine.claim({ goal: "checkout", scope: "slow", actor: who.ana, estimate: "30m", expects: "x", why: "again" })).held);
    assert.equal((await engine.submit({ ...s, requestId: "r20" })).kind, "land");
  });

  /** An engine over a store that can act while a submit is measuring. */
  const interleaved = () => over(new Interleaved());

  it("authorizes the claim where the land commits, so a claim replaced mid-submit is never completed [claims#serialized]", async () => {
    const { who, time, store, base, engine } = interleaved();
    await engine.claim({ goal: "checkout", scope: "race", actor: who.ana, estimate: "1h", expects: "x", ttlHours: 2, why: "mine" });
    const change = patch("race");
    const candidate = await store.candidate("checkout", base, base, change);
    store.during = async () => {
      // While ana's submit measures, the claim lapses and bo takes the scope over.
      time.tick(3);
      await engine.release({ goal: "checkout", scope: "race", actor: who.bo, why: "stalled" });
      await engine.claim({ goal: "checkout", scope: "race", actor: who.bo, estimate: "1h", expects: "x", why: "mine now" });
    };
    const out = (await engine.submit({ requestId: "race", goal: "checkout", base, change, actor: who.ana, scope: "race", why: "finish", inputs: evidence(who.runner, candidate, 90) })) as Rejected;
    assert.equal(out.kind, "reject");
    assert.match(out.reasons[0]!, /checkout\/race: held by op:bo/);
    assert.equal(await store.head("checkout"), base, "nothing landed");
    assert.deepEqual((await store.claimed("checkout")).map((c) => c.body.actor), ["op:bo"], "bo's claim was not completed by ana's land");
  });

  it("lets an authorized land finish across expiry, and rejects one authorized after it [claims#expiry-boundary]", async () => {
    const { who, time, store, base, engine } = interleaved();
    await engine.claim({ goal: "checkout", scope: "edge", actor: who.ana, estimate: "1h", expects: "x", ttlHours: 2, why: "w" });
    const change = patch("edge");
    const candidate = await store.candidate("checkout", base, base, change);
    store.during = async () => time.tick(3); // expiry passes after authorization, before commit
    const out = (await engine.submit({ requestId: "edge", goal: "checkout", base, change, actor: who.ana, scope: "edge", why: "w", inputs: evidence(who.runner, candidate, 90) })) as Landed;
    assert.equal(out.kind, "land");
    assert.ok(out.records[0]!.at > (await engine.records("checkout"))[0]!.claim!.expires, "committed after the claim expired");
    assert.deepEqual(await store.claimed("checkout"), [], "and completed it");

    await engine.claim({ goal: "checkout", scope: "late", actor: who.ana, estimate: "1h", expects: "x", ttlHours: 2, why: "w" });
    time.tick(3);
    const next = patch("late");
    const c2 = await store.candidate("checkout", candidate, candidate, next);
    const late = (await engine.submit({ requestId: "late", goal: "checkout", base: candidate, change: next, actor: who.ana, scope: "late", why: "w", inputs: evidence(who.runner, c2, 90) })) as Rejected;
    assert.match(late.reasons[0]!, /claim expired/);
    assert.equal(await store.head("checkout"), candidate);
  });
});

describe("judgments", () => {
  /** A land by `lander`, whose head is then up for judging. */
  async function landed(lander: "builder" | "ana") {
    const r = rig();
    const change = patch("j");
    const candidate = await r.store.candidate("checkout", r.base, r.base, change);
    const actor = r.who[lander];
    await r.engine.submit({ requestId: "r16", goal: "checkout", base: r.base, change, actor, ...(lander === "builder" ? { onBehalfOf: "op:ana" } : {}), why: "j", inputs: evidence(r.who.runner, candidate, 90) });
    return { ...r, subject: candidate };
  }

  it("records the score a runner executed the judge for, under the judge identity it names [judges#runner]", async () => {
    const { who, engine, subject } = await landed("builder");
    const record = await engine.judge({ goal: "tests.trustworthy", requestId: "j1", subject, score: 3, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "happy path only" });
    assert.equal(record.kind, "judgment");
    assert.equal(record.actor, "runner:judge");
    assert.deepEqual([record.judgment!.judge, record.judgment!.subject, record.judgment!.score], ["test-reviewer@abc", subject, 3]);
    assert.ok(verify(record, who.keys.verify));
    await assert.rejects(
      engine.judge({ goal: "tests.trustworthy", requestId: "j2", subject, score: 3, actor: who.judgeRunner, onBehalfOf: "op:ana", why: "no identity" }),
      /names its judge identity/,
    );
  });

  it("refuses a judgment of a head from whoever landed it, as judge runner or as operator [judges#no-self-scoring]", async () => {
    {
      const { who, engine, subject } = await landed("builder");
      await assert.rejects(
        engine.judge({ goal: "tests.trustworthy", requestId: "j0", subject, score: 5, actor: who.builder, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "self" }),
        /cannot judge it/,
      );
      assert.equal((await engine.judge({ goal: "tests.trustworthy", requestId: "j1", subject, score: 5, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "other" })).kind, "judgment");
    }
    {
      const { who, engine, subject } = await landed("ana");
      await assert.rejects(engine.judge({ goal: "tests.trustworthy", requestId: "j2", subject, score: 5, actor: who.ana, why: "my own work" }), /cannot judge it/);
      assert.deepEqual(await engine.records("tests.trustworthy"), []);
    }
  });

  it("refuses self-scoring from the chain of any goal that serves the judged goal [judges#no-self-scoring]", async () => {
    const { who, store, base, engine } = twoTargets();
    const change = patch("both");
    const candidate = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "m1", goal: ["checkout", "payments"], base, change, actor: who.builder, onBehalfOf: "op:ana", why: "both", inputs: evidence(who.runner, candidate, 90) });
    await assert.rejects(
      engine.judge({ goal: "tests.trustworthy", requestId: "mj", subject: candidate, score: 5, actor: who.builder, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "self" }),
      /cannot judge it/,
    );
  });

  it("records operators' own judgments beside the judge's, never editing its score [judges#operators]", async () => {
    const { who, engine, subject } = await landed("builder");
    const judged = await engine.judge({ goal: "tests.trustworthy", requestId: "j1", subject, score: 3, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "happy path only" });
    const mine = await engine.judge({ goal: "tests.trustworthy", requestId: "j2", subject, score: 5, actor: who.bo, of: recordHash(judged), why: "it would catch it" });
    assert.equal(mine.judgment!.judge, "op:bo", "under the operator's own identity");
    assert.equal(mine.judgment!.of, recordHash(judged));
    const [first] = await engine.records("tests.trustworthy");
    assert.deepEqual(first, judged, "the judge's record is untouched");
    await assert.rejects(engine.judge({ goal: "tests.trustworthy", requestId: "j3", subject, score: 5, actor: who.bo, judge: "op:ana", why: "as someone else" }), /must name the goal's judge/);
  });

  it("computes agreement with the judge and among operators on the same goal and subject [judges#agreement]", async () => {
    const { who, engine, subject } = await landed("builder");
    await engine.judge({ goal: "tests.trustworthy", requestId: "j1", subject, score: 3, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "happy path only" });
    await engine.judge({ goal: "tests.trustworthy", requestId: "j2", subject, score: 3, actor: who.ana, why: "agree" });
    await engine.judge({ goal: "tests.trustworthy", requestId: "j3", subject, score: 5, actor: who.bo, why: "disagree" });
    assert.deepEqual(agreement(await engine.records("tests.trustworthy"), "test-reviewer@abc"), { judge: "test-reviewer@abc", n: 1, withJudge: 0.5, amongOperators: 0 });
  });

  it("keeps what each judgment was judged against, so editing the goal never relabels it [judges#snapshot]", async () => {
    const { who, base, engine } = rig();
    const asked = { goal: "tests.trustworthy", subject: base, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "w" };
    const then = engine.graph.get("tests.trustworthy");
    await engine.judge({ ...asked, requestId: "s1", score: 3 });

    const rubric = { prompt: "./judges/tests-trustworthy-v2.md", scale: { 1: "Theatre", 5: "Catches it" } };
    engine.reload(chain().map((g) => (g.id === "tests.trustworthy" ? { ...g, statement: "A passing run means it works in production.", acceptance: { prod: "Runs in production." }, criteria: rubric } : g)));
    await engine.judge({ ...asked, requestId: "s2", score: 5 });

    const [old, now] = (await engine.records("tests.trustworthy")).map((r) => r.judgment!);
    assert.deepEqual(old!.against, { statement: then.statement, acceptance: {}, criteria: then.criteria });
    assert.deepEqual(now!.against, { statement: "A passing run means it works in production.", acceptance: { prod: "Runs in production." }, criteria: rubric });
    assert.equal(old!.judge, now!.judge, "the same judge revision: what changed is the goal, and the record says so");
  });
});

describe("signals", () => {
  /** tests.trustworthy serves a principle, so the scenario's state rolls up to it. */
  const principled = (scale: { [score: number]: string }): Goal[] => [
    ...chain().map((g) => (g.id === "tests.trustworthy" ? { ...g, serves: ["shipping"], criteria: { prompt: "./judges/tests-trustworthy.md", scale } } : g)),
    goal({ id: "shipping", statement: "What we ship works.", owner: "op:ana", ...review }),
  ];

  describe("over a quarter of work", () => {
    let s: Awaited<ReturnType<typeof scenario>>;
    // A five-point scale, so a falling score reads as a trend rather than a few steps.
    async function scenario() {
      const { who, time, store, base, engine } = rig(principled({ 1: "Theatre", 2: "Thin", 3: "Happy path", 4: "Most paths", 5: "Would catch it" }));
      let head = base;
      const land = async (id: string, coverage: number, more: object = {}) => {
        const change = patch(id);
        const candidate = await store.candidate("checkout", head, head, change);
        const out = await engine.submit({ requestId: id, goal: "checkout", base: head, change, actor: who.ana, why: id, inputs: evidence(who.runner, candidate, coverage), ...more });
        if (out.kind !== "reject") head = out.head;
        return out;
      };
      for (const id of ["l0", "l1", "l2", "l3"]) {
        await land(id, 86);
        time.tick(24 * 7);
      }
      await land("low", 80);
      await engine.claim({ goal: "checkout", scope: "tickets", actor: who.ana, estimate: "2h", expects: "fewer tickets", why: "w" });
      time.tick(1);
      await land("tickets", 86, { scope: "tickets", expect: { outcome: "fewer support tickets", observableBy: new Date(time.now().getTime() + 86_400_000).toISOString() } });
      for (const score of [5, 4, 3, 2, 1]) {
        time.tick(24 * 7);
        await engine.judge({ goal: "tests.trustworthy", requestId: `j${time.now().getTime()}`, subject: head, score, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "w" });
      }
      await engine.judge({ goal: "tests.trustworthy", requestId: "bo", subject: head, score: 1, actor: who.bo, why: "agree" });
      return { coverage: await engine.signals("coverage"), trust: await engine.signals("tests.trustworthy"), shipping: await engine.signals("shipping") };
    }
    before(async () => {
      s = await scenario();
    });

    it("calls a goal stalled while its gap is open and its velocity flat [signals#stalled]", () => {
      assert.equal(s.coverage.quantity!.gap, 9);
      assert.ok(s.coverage.quantity!.velocity!.flat);
      assert.ok(s.coverage.stalled);
      assert.equal(s.trust.stalled, false, "a goal with no quantity is never stalled");
    });

    it("counts lands, rejections, blocks per hold and open overrides [signals#friction]", () => {
      assert.deepEqual(s.coverage.friction, { lands: 5, rejections: 1, rejectRate: 1 / 6, blocksByHold: { coverage: 1 }, overrides: { open: 0, oldestHours: null } });
    });

    it("sets each claim's estimate beside the hours to its land [signals#sizing]", () => {
      assert.deepEqual(s.coverage.sizing, [{ scope: "tickets", estimate: "2h", hours: 1, expired: false }]);
    });

    it("reports an overdue review and lands whose expected outcome came due unobserved [signals#follow-up]", () => {
      assert.deepEqual(s.coverage.followUp.unobserved.map((u) => u.outcome), ["fewer support tickets"]);
      assert.ok(s.coverage.followUp.overdueReview);
    });

    it("flags drift: judge scores falling while every hold that serves the goal passes [signals#drift]", () => {
      assert.deepEqual(s.trust.drift, { falling: ["test-reviewer@abc"], holdsPass: true, drifting: true });
      assert.equal(s.coverage.drift.drifting, false);
    });

    it("reports each judge's agreement with operators [signals#calibration]", () => {
      assert.deepEqual(s.trust.calibration.map((c) => [c.judge, c.n, c.withJudge, c.amongOperators]), [["test-reviewer@abc", 1, 1, null]]);
    });

    it("rolls drift, stalls and overdue reviews up to the principle the work serves [signals#rollup]", () => {
      assert.equal(s.shipping.quantity, null, "the principle has no measure of its own");
      assert.deepEqual(s.shipping.rollup, { stalled: ["coverage"], drifting: ["tests.trustworthy"], overdue: ["checkout", "coverage", "tests.trustworthy"], failing: [], overridden: [] });
    });
  });

  it("calls falling scores no drift while a hold that serves the goal fails [signals#drift]", async () => {
    const { who, time, store, base, engine } = rig(principled({ 1: "Theatre", 2: "Thin", 3: "Happy path", 4: "Most paths", 5: "Would catch it" }));
    const change = patch("hot");
    const hot = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "hot", goal: "checkout", base, change, actor: who.ana, why: "outage", inputs: evidence(who.runner, hot, 60), override: { holds: ["coverage"], reason: "INC" } });
    for (const score of [5, 4, 3, 2, 1]) {
      time.tick(24 * 7);
      await engine.judge({ goal: "tests.trustworthy", requestId: `j${score}`, subject: hot, score, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "w" });
    }
    assert.deepEqual((await engine.signals("tests.trustworthy")).drift, { falling: ["test-reviewer@abc"], holdsPass: false, drifting: false });
  });

  it("reports how many overrides are open and the age of the oldest [signals#friction]", async () => {
    const { who, time, store, base, engine } = rig();
    const change = patch("hot");
    const hot = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "hot", goal: "checkout", base, change, actor: who.ana, why: "outage", inputs: evidence(who.runner, hot, 60), override: { holds: ["coverage"], reason: "INC" } });
    time.tick(5);
    assert.deepEqual((await engine.signals("checkout")).friction.overrides, { open: 1, oldestHours: 5 });
  });

  it("marks a claim that expired unfinished [signals#sizing]", async () => {
    const { who, time, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "slow", actor: who.ana, estimate: "1d", expects: "x", ttlHours: 2, why: "w" });
    time.tick(3);
    await engine.release({ goal: "checkout", scope: "slow", actor: who.bo, why: "stalled" });
    await engine.claim({ goal: "checkout", scope: "quick", actor: who.ana, estimate: "1h", expects: "x", why: "w" });
    await engine.release({ goal: "checkout", scope: "quick", actor: who.ana, why: "dropped" });
    assert.deepEqual((await engine.signals("checkout")).sizing, [
      { scope: "slow", estimate: "1d", hours: null, expired: true },
      { scope: "quick", estimate: "1h", hours: null, expired: false },
    ]);
  });

  it("reports which goals below are failing or overridden, and nothing when all is well [signals#rollup]", async () => {
    const { who, time, store, base, engine } = rig(principled({ 1: "Theatre", 3: "Happy path", 5: "Would catch it" }));
    const change = patch("good");
    const good = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "u1", goal: "checkout", base, change, actor: who.ana, why: "good", inputs: evidence(who.runner, good, 96) });
    assert.deepEqual((await engine.signals("shipping")).rollup, { stalled: [], drifting: [], overdue: [], failing: [], overridden: [] });

    time.tick(1);
    const hot = patch("hot");
    const bad = await store.candidate("checkout", good, good, hot);
    await engine.submit({ requestId: "u2", goal: "checkout", base: good, change: hot, actor: who.ana, why: "hotfix", inputs: evidence(who.runner, bad, 60), override: { holds: ["coverage"], reason: "INC" } });
    const rollup = (await engine.signals("shipping")).rollup;
    assert.deepEqual(rollup.failing, ["checkout", "coverage"]);
    assert.deepEqual(rollup.overridden, ["checkout", "coverage"], "the workspace it landed on, and the hold it bypassed");
  });
});

describe("due", () => {
  it("lists due timed reviews, and reviews waiting on an event apart [goal.unit#due]", async () => {
    const launch = goal({ id: "launch", statement: "The launch is reviewed at release.", owner: "op:ana", nextReview: { on: "release" } });
    const { time, engine } = rig([...chain(), launch]);
    const before = await engine.due();
    assert.deepEqual(before.due, []);
    assert.deepEqual(before.waitingOn.map((w) => [w.goal.id, w.review]), [["launch", { on: "release" }]]);

    time.tick(24 * 31);
    const after = await engine.due();
    assert.deepEqual(after.due.map((g) => g.id).sort(), ["base", "checkout", "coverage", "tests.trustworthy", "ts-style"]);
    assert.deepEqual(after.waitingOn.map((w) => w.goal.id), ["launch"], "an event review is never due by the clock");
    assert.ok((await engine.read("checkout")).due);
  });
});
