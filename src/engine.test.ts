import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { attest } from "./inputs.ts";
import { recordHash, verifyChain, type Record } from "./record.ts";
import { agreement } from "./judge.ts";
import { ChainError, Engine } from "./engine.ts";
import { MemoryStore, type Patch } from "./store/memory.ts";
import type { Write } from "./store/store.ts";
import { actors, chain, clock, COVERAGE, evidence, rig } from "./testing/fixture.ts";
import type { Landed, Rejected } from "./submit.ts";

const patch = (name: string): Patch => ({ files: { [`src/${name}.ts`]: `export const ${name} = true;\n` } });

describe("submit", () => {
  it("lands a passing change, records it, and certifies the head [submit#measures-candidate records#shape records#certified inputs.attested#kept]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("a");
    const candidate = await store.candidate("checkout", base, base, change);

    const out = (await engine.submit({
      requestId: "r1",
      goal: "checkout",
      base,
      change,
      actor: who.builder,
      onBehalfOf: "op:ana",
      serves: ["coverage"],
      why: "add a",
      inputs: evidence(who.runner, candidate, 91),
      expect: { outcome: "coverage stays above 90", observableBy: "2026-11-08T00:00:00.000Z" },
    })) as Landed;

    assert.equal(out.kind, "land");
    assert.equal(out.head, candidate);
    assert.equal(await store.head("checkout"), candidate);
    const [record] = out.records;
    assert.equal(record!.kind, "land");
    assert.equal(record!.onBehalfOf, "op:ana");
    assert.equal(record!.results.length, 2);
    assert.ok(record!.results.every((r) => r.verdict === "pass"));
    assert.equal(record!.inputs.length, 2);
    assert.deepEqual(record!.review, { at: "2026-11-08T00:00:00.000Z" });

    const view = await engine.read("checkout");
    assert.equal(view.certification, "certified");
    assert.equal(view.lock, record!.lock);
    assert.deepEqual(verifyChain(await engine.records("checkout"), who.keys.verify), { ok: true });
    for (const hash of record!.inputs) assert.ok(await store.input(hash), "the store keeps what the verdict read");
  });

  it("lands and records in one write: a write that fails leaves no land and no record [submit#one-write submit#atomic-targets git.truth#memory-store]", async () => {
    class Flaky extends MemoryStore {
      fail = false;
      override async write(writes: Write[]): Promise<void> {
        if (this.fail) throw new Error("disk full");
        return super.write(writes);
      }
    }
    const who = actors();
    const store = new Flaky();
    const base = store.seed("checkout", { "src/index.ts": "export const v = 1;\n" });
    const engine = new Engine<Patch>({ goals: chain(), store, signer: who.engine, trust: who.keys, now: clock().now });
    const change = patch("atomic");
    const candidate = await store.candidate("checkout", base, base, change);
    store.fail = true;
    await assert.rejects(engine.submit({ requestId: "r0", goal: "checkout", base, change, actor: who.ana, why: "a", inputs: evidence(who.runner, candidate, 90) }), /disk full/);
    assert.equal(await store.head("checkout"), base, "no unrecorded land");
    assert.deepEqual(await engine.records("checkout"), []);
    store.fail = false;
    assert.equal((await engine.submit({ requestId: "r0", goal: "checkout", base, change, actor: who.ana, why: "a", inputs: evidence(who.runner, candidate, 90) })).kind, "land");
  });

  it("believes nothing it reads until the chain verifies [records#chain-verified records#verify-on-read records#signing]", async () => {
    class Tampered extends MemoryStore {
      edit: ((records: Record[]) => Record[]) | null = null;
      override async records(goal: string): Promise<Record[]> {
        const records = await super.records(goal);
        return this.edit ? this.edit(records) : records;
      }
    }
    const who = actors();
    const store = new Tampered();
    const base = store.seed("checkout", { "src/index.ts": "export const v = 1;\n" });
    const engine = new Engine<Patch>({ goals: chain(), store, signer: who.engine, trust: who.keys, now: clock().now });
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
    const who = actors();
    const store = new Counting();
    let head = store.seed("checkout", { "src/index.ts": "export const v = 1;\n" });
    const engine = new Engine<Patch>({ goals: chain(), store, signer: who.engine, trust: who.keys, now: clock().now });
    for (let i = 0; i < 30; i++) {
      const change = patch(`n${i}`);
      const candidate = await store.candidate("checkout", head, head, change);
      head = ((await engine.submit({ requestId: `n${i}`, goal: "checkout", base: head, change, actor: who.ana, why: "n", inputs: evidence(who.runner, candidate, 90) })) as Landed).head;
    }
    assert.equal((await engine.records("checkout")).length, 30);
    assert.ok(store.read <= 30, `each record is read once, not once per land: read ${store.read}`);

    store.rewrite = true; // history replaced under a reader that already believed it
    const change = patch("after");
    await assert.rejects(engine.submit({ requestId: "after", goal: "checkout", base: head, change, actor: who.ana, why: "x" }), (e: Error) => e instanceof ChainError);
  });

  it("rejects a failing change and names the goal whose bound binds [goal.unit#binding-goal submit#one-write]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("b");
    const candidate = await store.candidate("checkout", base, base, change);
    const out = (await engine.submit({ requestId: "r2", goal: "checkout", base, change, actor: who.ana, why: "b", inputs: evidence(who.runner, candidate, 82) })) as Rejected;
    assert.equal(out.kind, "reject");
    assert.match(out.reasons[0]!, /^coverage: artifact:coverage.changed@2 % fail \(82\) — 82 is below min 85/);
    assert.equal(await store.head("checkout"), base);
    assert.equal((await engine.records("checkout")).at(-1)!.kind, "reject");
  });

  it("treats missing or untrusted evidence as unknown, which never passes [goal.unit#verdicts inputs.attested#attesters inputs.attested#bound inputs.attested#unknown]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("c");
    const candidate = await store.candidate("checkout", base, base, change);

    const missing = await engine.check({ requestId: "r3", goal: "checkout", base, change, actor: who.ana, why: "c", inputs: [] });
    assert.equal(missing.verdict, "unknown");
    assert.ok(missing.blocks.some((b) => /no attested input artifact:coverage.changed/.test(b)));

    const selfServed = await engine.check({
      requestId: "r3",
      goal: "checkout",
      base,
      change,
      actor: who.ana,
      why: "c",
      inputs: [attest(who.ana, { name: COVERAGE.from, subject: candidate, content: { lines: 99 } })],
    });
    assert.equal(selfServed.verdict, "unknown");
    assert.deepEqual(selfServed.rejectedInputs.map((p) => p.reason), ["attested by the submitting actor"]);

    const wrongSubject = await engine.check({ requestId: "r3", goal: "checkout", base, change, actor: who.ana, why: "c", inputs: evidence(who.runner, base, 99) });
    assert.match(wrongSubject.rejectedInputs[0]!.reason, /not this change/);
    assert.equal(await store.head("checkout"), base, "check never lands");
  });

  it("returns the recorded result for a repeated request id [submit#request-id]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("d");
    const candidate = await store.candidate("checkout", base, base, change);
    const s = { requestId: "r4", goal: "checkout", base, change, actor: who.ana, why: "d", inputs: evidence(who.runner, candidate, 90) };
    const first = (await engine.submit(s)) as Landed;
    const again = (await engine.submit(s)) as Landed;
    assert.equal(again.kind, "land");
    assert.equal(recordHash(again.records[0]!), recordHash(first.records[0]!));
    assert.equal((await engine.records("checkout")).length, 1);
  });

  it("requires an agent to act on behalf of a person the operator trusts [records#trust-ring]", async () => {
    const { who, base, engine } = rig();
    await assert.rejects(engine.submit({ requestId: "r5", goal: "checkout", base, change: patch("e"), actor: who.builder, why: "e" }), /on behalf of a named person/);
    await assert.rejects(engine.submit({ requestId: "r5", goal: "checkout", base, change: patch("e"), actor: who.builder, onBehalfOf: "agent:other", why: "e" }), /not a person/);
    await assert.rejects(engine.submit({ requestId: "r5", goal: "checkout", base, change: patch("e"), actor: who.builder, onBehalfOf: "op:nobody", why: "e" }), /not a person the operator trusts/);
    await assert.rejects(engine.claim({ goal: "checkout", scope: "s", actor: who.builder, onBehalfOf: "op:nobody", estimate: "1h", expects: "x", why: "y" }), /not a person the operator trusts/);
    assert.deepEqual(await engine.records("checkout"), []);
  });

  it("measures against the head a change actually lands on [submit#queue submit#carry inputs.attested#bound]", async () => {
    const { who, store, base, engine } = rig();
    const first = patch("f1");
    const c1 = await store.candidate("checkout", base, base, first);
    await engine.submit({ requestId: "r6a", goal: "checkout", base, change: first, actor: who.ana, why: "f1", inputs: evidence(who.runner, c1, 90) });

    // Evidence about base + f2, but it will land on c1 + f2: the runner must re-test there.
    const second = patch("f2");
    const stale = await store.candidate("checkout", base, base, second);
    const out = (await engine.submit({ requestId: "r6b", goal: "checkout", base, change: second, actor: who.ana, why: "f2", inputs: evidence(who.runner, stale, 90) })) as Rejected;
    assert.equal(out.kind, "reject");
    assert.match(out.reasons[0]!, /not this change/);

    const real = await store.candidate("checkout", c1, base, second);
    const ok = (await engine.submit({ requestId: "r6c", goal: "checkout", base, change: second, actor: who.ana, why: "f2", inputs: evidence(who.runner, real, 90) })) as Landed;
    assert.equal(ok.kind, "land");
    assert.deepEqual(Object.keys(store.files("checkout", ok.head)!).sort(), ["src/f1.ts", "src/f2.ts", "src/index.ts"]);
  });

  it("rejects a change that conflicts with the head [submit#carry submit#request-id records#reject-blocks]", async () => {
    const { who, store, base, engine } = rig();
    const edit = (text: string): Patch => ({ files: { "src/index.ts": text } });
    const c1 = await store.candidate("checkout", base, base, edit("one"));
    await engine.submit({ requestId: "r7a", goal: "checkout", base, change: edit("one"), actor: who.ana, why: "1", inputs: evidence(who.runner, c1, 90) });
    const out = (await engine.submit({ requestId: "r7b", goal: "checkout", base, change: edit("two"), actor: who.ana, why: "2" })) as Rejected;
    assert.equal(out.kind, "reject");
    assert.match(out.reasons[0]!, /src\/index.ts changed on checkout/);
    assert.deepEqual(out.records[0]!.reasons, out.reasons, "the record carries the block no measure produced");
    const again = (await engine.submit({ requestId: "r7b", goal: "checkout", base, change: edit("two"), actor: who.ana, why: "2" })) as Rejected;
    assert.deepEqual(again.reasons, out.reasons, "a retry returns the complete prior outcome");
    assert.equal((await engine.records("checkout")).filter((r) => r.kind === "reject").length, 1);
  });

  it("serializes submits to the same goal through the queue [submit#queue]", async () => {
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
    assert.equal(rb.kind, "land");
    assert.equal(await store.head("checkout"), cab);
  });
});

describe("break-glass", () => {
  it("lets a person, never an agent, land a failing change and freezes the goal past expiry [submit#break-glass submit#repair-only records#states]", async () => {
    const { who, time, store, base, engine } = rig();
    const change = patch("h");
    const candidate = await store.candidate("checkout", base, base, change);
    const inputs = evidence(who.runner, candidate, 60);
    const override = { holds: ["coverage"], reason: "hotfix for outage INC-7" };

    await assert.rejects(
      engine.submit({ requestId: "r9", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", why: "h", inputs, override }),
      /only a named person can break glass/,
    );
    await assert.rejects(
      engine.submit({ requestId: "r9", goal: "checkout", base, change, actor: who.ana, why: "h", inputs, override: { holds: ["base"], reason: "x" } }),
      /must name every failing hold; missing coverage/,
    );

    const out = (await engine.submit({ requestId: "r9", goal: "checkout", base, change, actor: who.ana, why: "h", inputs, override })) as Landed;
    assert.equal(out.kind, "override");
    assert.equal(out.records[0]!.results.find((r) => r.goal === "coverage")!.verdict, "fail", "the failing result stays failed");
    assert.equal(out.records[0]!.override!.expires, "2026-11-04T00:00:00.000Z");
    assert.ok(out.repair);
    assert.equal(out.repair!.owner, "op:ana");
    assert.deepEqual(out.repair!.serves, ["coverage"]);
    assert.equal((await engine.read("checkout")).certification, "overridden");

    // Still inside the window: ordinary work lands under its holds.
    const c2 = await store.candidate("checkout", candidate, candidate, patch("h2"));
    const ok = await engine.submit({ requestId: "r10", goal: "checkout", base: candidate, change: patch("h2"), actor: who.ana, why: "more", inputs: evidence(who.runner, c2, 70) });
    assert.equal(ok.kind, "reject", "coverage is still below the hold; only the override bypassed it");

    time.tick(80);
    const frozen = (await engine.submit({ requestId: "r11", goal: "checkout", base: candidate, change: patch("h3"), actor: who.ana, why: "feature" })) as Rejected;
    assert.match(frozen.reasons[0]!, /accepts only repairs/);
    assert.ok((await engine.read("checkout")).overrides.frozen);
    const replay = (await engine.submit({ requestId: "r11", goal: "checkout", base: candidate, change: patch("h3"), actor: who.ana, why: "feature" })) as Rejected;
    assert.deepEqual(replay.reasons, frozen.reasons);

    const fix = patch("tests");
    const c3 = await store.candidate("checkout", candidate, candidate, fix);
    const repaired = (await engine.submit({
      requestId: "r12",
      goal: "checkout",
      base: candidate,
      change: fix,
      actor: who.ana,
      serves: [out.repair!.id],
      why: "restore coverage",
      inputs: evidence(who.runner, c3, 92),
    })) as Landed;
    assert.equal(repaired.kind, "land");
    const view = await engine.read("checkout");
    assert.deepEqual(view.overrides, { open: [], frozen: false });
    assert.equal(view.certification, "certified");
  });
});

describe("repairs", () => {
  async function expiredOverride() {
    const r = rig();
    const { who, time, store, base, engine } = r;
    const change = patch("hotfix");
    const candidate = await store.candidate("checkout", base, base, change);
    const out = (await engine.submit({ requestId: "o1", goal: "checkout", base, change, actor: who.ana, why: "outage", inputs: evidence(who.runner, candidate, 60), override: { holds: ["coverage"], reason: "INC-9" } })) as Landed;
    time.tick(80);
    return { ...r, head: candidate, repair: out.repair!.id };
  }

  it("refuses a repair that would break glass again, in check and submit alike [submit#no-second-bypass submit#check-preview]", async () => {
    const { who, store, engine, head, repair } = await expiredOverride();
    const change = patch("still-uncovered");
    const candidate = await store.candidate("checkout", head, head, change);
    const s = { requestId: "o2", goal: "checkout", base: head, change, actor: who.ana, serves: [repair], why: "repair?", inputs: evidence(who.runner, candidate, 60), override: { holds: ["coverage"], reason: "again" } };

    const preview = await engine.check(s);
    assert.equal(preview.verdict, "fail");
    assert.ok(preview.blocks.includes("checkout: a repair must pass every hold; it cannot break glass again"));
    const out = (await engine.submit(s)) as Rejected;
    assert.equal(out.kind, "reject");
    assert.deepEqual(out.reasons, preview.blocks.filter((b) => !b.startsWith("coverage:")));
    assert.equal(await store.head("checkout"), head, "nothing landed");
    assert.equal((await engine.read("checkout")).overrides.open.length, 1);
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
});

describe("staleness and self-grading", () => {
  it("goes stale when a governing bound tightens, and an observe clears it [records#certified records#states]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("i");
    const candidate = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "r13", goal: "checkout", base, change, actor: who.ana, why: "i", inputs: evidence(who.runner, candidate, 91) });

    engine.reload(chain({ coverageMin: 90 })); // steering landed elsewhere; new rules apply from here on
    assert.equal((await engine.read("checkout")).certification, "stale");

    await engine.observe({ goal: "checkout", requestId: "o1", actor: who.ana, why: "re-check under the new bound", inputs: evidence(who.runner, candidate, 91) });
    assert.equal((await engine.read("checkout")).certification, "certified");

    engine.reload(chain({ coverageMin: 93 }));
    await engine.observe({ goal: "checkout", requestId: "o2", actor: who.ana, why: "re-check", inputs: evidence(who.runner, candidate, 91) });
    assert.equal((await engine.read("checkout")).certification, "failing");
  });

  it("checks a change against the goals in force before it [submit#no-self-grading]", async () => {
    const { who, store, base, engine } = rig();
    const loosen: Patch = { files: { "goals/coverage.ts": "hold: { min: 10 }" } };
    const candidate = await store.candidate("checkout", base, base, loosen);
    const out = await engine.submit({ requestId: "r14", goal: "checkout", base, change: loosen, actor: who.ana, why: "loosen", inputs: evidence(who.runner, candidate, 50) });
    assert.equal(out.kind, "reject", "the old bound applies to the change that would weaken it");
    assert.deepEqual(engine.loosenings(chain({ coverageMin: 80 })).map((l) => l.goal), ["checkout"]);
  });
});

describe("claims", () => {
  it("locks a scope to the first claimant and releases it when the work lands [claims#names claims#lock claims#release claims#completes claims#sizing]", async () => {
    const { who, time, store, base, engine } = rig();
    const first = await engine.claim({ goal: "checkout", scope: "cart-totals", actor: who.builder, onBehalfOf: "op:ana", estimate: "2h", expects: "cart total rounding bug gone", why: "fix INC-8" });
    assert.ok(first.held);
    const second = await engine.claim({ goal: "checkout", scope: "cart-totals", actor: who.bo, estimate: "1h", expects: "same", why: "same" });
    assert.equal(second.held, false);
    assert.equal((second as { expired: boolean }).expired, false);

    await engine.checkpoint({ goal: "checkout", scope: "cart-totals", actor: who.builder, onBehalfOf: "op:ana", head: "private-branch-state", why: "tests written" });
    await assert.rejects(engine.release({ goal: "checkout", scope: "cart-totals", actor: who.bo, why: "take over" }), /held by agent:builder/);

    const change = patch("totals");
    const candidate = await store.candidate("checkout", base, base, change);
    time.tick(3);
    const out = await engine.submit({ requestId: "r15", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", scope: "cart-totals", why: "fix", inputs: evidence(who.runner, candidate, 90) });
    assert.equal(out.kind, "land");
    assert.deepEqual(await store.claimed("checkout"), []);

    const signals = await engine.signals("checkout");
    assert.deepEqual(signals.sizing, [{ scope: "cart-totals", estimate: "2h", hours: 3, expired: false }]);
    assert.equal(signals.friction.lands, 1);
  });

  it("refuses to checkpoint or land under a claim someone else holds, or none at all [claims#checkpoints claims#must-hold submit#check-preview]", async () => {
    const { who, store, base, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "theirs", actor: who.bo, estimate: "1h", expects: "x", why: "bo's work" });
    await assert.rejects(engine.checkpoint({ goal: "checkout", scope: "theirs", actor: who.ana, head: "h", why: "not mine" }), /held by op:bo/);

    const change = patch("steal");
    const candidate = await store.candidate("checkout", base, base, change);
    const s = { goal: "checkout", base, change, actor: who.ana, why: "complete bo's claim", inputs: evidence(who.runner, candidate, 90) };
    const preview = await engine.check({ ...s, requestId: "r17", scope: "theirs" });
    assert.equal(preview.verdict, "fail");
    assert.match(preview.blocks[0]!, /checkout\/theirs: held by op:bo/);

    const out = (await engine.submit({ ...s, requestId: "r17", scope: "theirs" })) as Rejected;
    assert.equal(out.kind, "reject");
    assert.match(out.reasons[0]!, /held by op:bo/);
    assert.equal(await store.head("checkout"), base, "nothing landed");
    assert.equal((await store.claimed("checkout")).length, 1, "bo still holds the claim");

    const none = (await engine.submit({ ...s, requestId: "r18", scope: "nobody-claimed-this" })) as Rejected;
    assert.match(none.reasons[0]!, /no claim to complete/);
  });

  it("ends a claim's authority at expiry even while its ref exists [claims#expiry claims#must-hold]", async () => {
    const { who, time, store, base, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "slow", actor: who.ana, estimate: "1h", expects: "x", ttlHours: 2, why: "w" });
    time.tick(3);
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

  it("lets anyone release an expired claim, keeping its checkpoints [claims#release submit#side-calls]", async () => {
    const { who, time, engine } = rig();
    await engine.claim({ goal: "checkout", scope: "slow", actor: who.ana, estimate: "1d", expects: "x", ttlHours: 2, why: "w" });
    time.tick(3);
    assert.equal(await engine.release({ goal: "checkout", scope: "slow", actor: who.bo, why: "stalled" }), true);
    const records = await engine.records("checkout");
    assert.deepEqual(records.map((r) => r.kind), ["claim", "checkpoint"]);
    assert.match(records[1]!.why, /^expired:/);
    assert.equal((await engine.signals("checkout")).sizing[0]!.expired, true);
  });
});

describe("judgments", () => {
  it("records scores, refuses self-scoring, and measures agreement [judges#runner judges#no-self-scoring judges#operators judges#agreement]", async () => {
    const { who, store, base, engine } = rig();
    const change = patch("j");
    const candidate = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "r16", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", why: "j", inputs: evidence(who.runner, candidate, 90) });

    await assert.rejects(
      engine.judge({ goal: "tests.trustworthy", requestId: "j0", subject: candidate, score: 5, actor: who.builder, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "self" }),
      /cannot judge it/,
    );
    await assert.rejects(engine.judge({ goal: "coverage", requestId: "j0", subject: candidate, score: 5, actor: who.ana, why: "" }), /has no judge/);
    await assert.rejects(engine.judge({ goal: "tests.trustworthy", requestId: "j0", subject: candidate, score: 4, actor: who.ana, why: "" }), /not on the scale/);

    await engine.judge({ goal: "tests.trustworthy", requestId: "j1", subject: candidate, score: 3, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: "test-reviewer@abc", why: "happy path only" });
    await engine.judge({ goal: "tests.trustworthy", requestId: "j2", subject: candidate, score: 3, actor: who.ana, why: "agree" });
    await engine.judge({ goal: "tests.trustworthy", requestId: "j3", subject: candidate, score: 5, actor: who.bo, why: "disagree" });

    const a = agreement(await engine.records("tests.trustworthy"), "test-reviewer@abc");
    assert.deepEqual(a, { judge: "test-reviewer@abc", n: 1, withJudge: 0.5, amongOperators: 0 });
    assert.deepEqual((await engine.signals("tests.trustworthy")).calibration, [a]);
  });
});

describe("read", () => {
  it("makes a land's expectation the next review until it is observed [submit#expectation]", async () => {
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
  });

  it("reports due reviews and the obligations a goal owes [goal.unit#due records#states]", async () => {
    const { time, engine } = rig();
    assert.deepEqual((await engine.due()).due, []);
    time.tick(24 * 31);
    assert.deepEqual((await engine.due()).due.map((g) => g.id).sort(), ["base", "checkout", "coverage", "tests.trustworthy", "ts-style"]);
    const view = await engine.read("checkout");
    assert.ok(view.due);
    assert.deepEqual(view.obligations.map((o) => [o.boundBy, o.bound]), [[ "base", { choice: ["MIT", "Apache-2.0"] }], ["coverage", { min: 85 }]]);
    assert.equal((await engine.read("tests.trustworthy")).certification, "none");
  });
});
