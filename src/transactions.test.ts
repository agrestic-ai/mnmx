import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Engine } from "./engine.ts";
import { goal } from "./goal.ts";
import type { Hash } from "./hash.ts";
import { MemoryStore, type Patch } from "./store/memory.ts";
import { Contention, type Write } from "./store/store.ts";
import { actors, clock } from "./testing/fixture.ts";

class Interleaved extends MemoryStore {
  beforeRecordHead: ((goal: string) => Promise<void>) | undefined;
  override async recordHead(goal: string) {
    await this.beforeRecordHead?.(goal);
    return super.recordHead(goal);
  }
  duringCandidate: (() => Promise<void>) | undefined;
  duringWrite: (() => Promise<void>) | undefined;
  override async candidate(workspace: string, head: Hash | null, base: Hash, change: Patch) {
    const candidate = await super.candidate(workspace, head, base, change);
    const during = this.duringCandidate;
    this.duringCandidate = undefined;
    await during?.();
    return candidate;
  }
  override async write(writes: Write[]) {
    const during = this.duringWrite;
    this.duringWrite = undefined;
    await during?.();
    return super.write(writes);
  }
}

function setup(targets = ["work"]) {
  const who = actors();
  const time = clock();
  const store = new Interleaved();
  const base = store.seed("main", { "a": "a" });
  const goals = targets.map((id) => goal({ id, statement: "Ship work", owner: who.ana.id, workspace: "main", nextReview: { at: "2026-12-01T00:00:00.000Z" } }));
  const options = { goals, store, signer: who.engine, trust: who.keys, now: time.now };
  return { who, store, time, base, first: new Engine(options), second: new Engine(options) };
}

describe("transactions", () => {
  it("returns one recorded outcome when separate engines submit the same no-op concurrently [submit#request-id]", async () => {
    const { who, store, base, first, second } = setup();
    const request = { requestId: "same", goal: "work", base, change: { files: {} }, actor: who.ana, why: "No-op" };
    let concurrent: Awaited<ReturnType<typeof second.submit>> | undefined;
    store.duringCandidate = async () => { concurrent = await second.submit(request); };
    const result = await first.submit(request);
    assert.equal(concurrent?.replayed, false, "the concurrent engine recorded it");
    assert.equal(result.replayed, true);
    assert.deepEqual({ ...result, replayed: false }, { ...concurrent!, replayed: false }, "the other returned the same decision");
    assert.equal((await first.records("work")).length, 1);
  });

  it("retries a multi-target prior outcome read split by a concurrent winner [submit#request-id]", async () => {
    const { who, store, base, first, second } = setup(["work", "other"]);
    const request = { requestId: "multi", goal: ["work", "other"], base, change: { files: {} }, actor: who.ana, why: "No-op" };
    let otherReads = 0;
    let concurrent: Awaited<ReturnType<typeof second.submit>> | undefined;
    store.beforeRecordHead = async (id) => {
      if (id !== "other" || ++otherReads !== 2) return;
      store.beforeRecordHead = undefined;
      concurrent = await second.submit(request);
    };
    const result = await first.submit(request);
    assert.ok(concurrent);
    assert.equal(concurrent.replayed, false, "the concurrent engine recorded it");
    assert.equal(result.replayed, true);
    assert.deepEqual({ ...result, replayed: false }, { ...concurrent, replayed: false }, "the other returned the same decision");
    assert.equal(result.records.length, 2);
    assert.equal((await first.records("work")).length, 1);
    assert.equal((await first.records("other")).length, 1);
  });

  it("reports request id reuse with a partially overlapping target set without adding records [submit#request-id]", async () => {
    const { who, store, base, first, second } = setup(["work", "other"]);
    const request = { requestId: "overlap", goal: "work", base, change: { files: {} }, actor: who.ana, why: "No-op" };
    await first.submit(request);
    await assert.rejects(second.submit({ ...request, goal: ["work", "other"] }), (error: unknown) => error instanceof Contention && /original target set/.test(error.message));
    assert.equal((await first.records("work")).length, 1);
    assert.equal((await first.records("other")).length, 0);
    assert.equal(await store.head("main"), base);
  });

  it("records one rejection when another engine rejects between decision and write [submit#request-id]", async () => {
    const { who, store, base, first, second } = setup();
    const request = { requestId: "rejected", goal: "work", base, change: { files: {} }, scope: "absent", actor: who.ana, why: "Reject" };
    let concurrent: Awaited<ReturnType<typeof second.submit>> | undefined;
    store.duringWrite = async () => { concurrent = await second.submit(request); };
    const result = await first.submit(request);
    assert.equal(concurrent?.replayed, false, "the concurrent engine recorded it");
    assert.equal(result.replayed, true);
    assert.deepEqual({ ...result, replayed: false }, { ...concurrent!, replayed: false }, "the other returned the same rejection");
    assert.equal((await first.records("work")).length, 1);
  });

  it("leaves neither claim nor record when the claim transaction fails [claims#lock]", async () => {
    const { who, store, first } = setup();
    store.duringWrite = async () => { throw new Error("disk full"); };
    await assert.rejects(first.claim({ goal: "work", scope: "scope", actor: who.ana, estimate: "1", expects: "progress", why: "claim" }), /disk full/);
    assert.deepEqual(await store.claimed("work"), []);
    assert.deepEqual(await first.records("work"), []);
  });

  it("leaves no claim when signing its record fails [claims#lock]", async () => {
    const { who, store, first } = setup();
    await assert.rejects(first.claim({ goal: "work", scope: "scope", actor: { ...who.ana, sign() { throw new Error("signing failed"); } }, estimate: "1", expects: "progress", why: "claim" }), /signing failed/);
    assert.deepEqual(await store.claimed("work"), []);
    assert.deepEqual(await first.records("work"), []);
  });

  it("refuses a checkpoint whose claim was released while signing [claims#checkpoints]", async () => {
    const { who, store, base, first, second } = setup();
    await first.claim({ goal: "work", scope: "scope", actor: who.ana, estimate: "1", expects: "progress", why: "claim" });
    store.duringWrite = async () => {
      await second.release({ goal: "work", scope: "scope", actor: who.ana, why: "release" });
    };
    await assert.rejects(first.checkpoint({ goal: "work", scope: "scope", actor: who.ana, head: base, why: "progress" }), Contention);
    assert.equal((await first.records("work")).length, 2);
  });
});


describe("claim-next", () => {
  const items = [{id: "231", expects: "Verify inspection timing"}, {id: "232", expects: "Verify delivery"}];

  it("validates the full queue before acquiring and keeps tracker IDs distinct", async () => {
    const {who, first} = setup();
    const request = {goal: "work", actor: who.ana, why: "review", mode: "parallel" as const};
    await assert.rejects(first.claimNext({...request, items: [items[0]!, items[0]!]}), /duplicate queue item/);
    assert.equal((await first.records("work")).length, 0);
    const queue = ["Park/231", "park/231"].map(id => ({id, expects: "deliver"}));
    const a = await first.claimNext({...request, items: queue});
    const b = await first.claimNext({...request, items: queue});
    assert.equal(a.status, "claimed");
    assert.equal(b.status, "claimed");
    assert.notEqual(a.scope, b.scope);
  });

  it("orders work across engines, exposes checkpoints, and optionally skips occupied items", async () => {
    const {who, base, first, second} = setup();
    const request = {goal: "work", actor: who.ana, items, why: "scheduled review", worker: "daily-review"};
    const a = await first.claimNext(request);
    assert.equal(a.status, "claimed");
    await first.checkpoint({...request, scope: a.scope, token: a.token, head: base});
    const waiting = await second.claimNext({...request, actor: who.bo});
    assert.deepEqual(waiting, {status: "held", held: [{item: items[0], owner: who.ana.id, worker: "daily-review", expires: a.expires, checkpoint: base}]});
    const parallel = await second.claimNext({...request, mode: "parallel", actor: who.bo});
    assert.equal(parallel.status, "claimed");
    assert.equal(parallel.item.id, "232");
  });

  it("rejects a stale token even when the new worker uses the same signer", async () => {
    const {who, time, base, first, second} = setup();
    const request = {goal: "work", actor: who.ana, items, why: "review", ttlHours: 1};
    const old = await first.claimNext(request);
    assert.equal(old.status, "claimed");
    await first.checkpoint({...request, scope: old.scope, token: old.token, head: base});
    time.tick(2);
    const current = await second.claimNext(request);
    assert.equal(current.status, "claimed");
    assert.notEqual(current.token, old.token);
    assert.equal(current.checkpoint, base);
    const submission = {...request, requestId: "land-current", scope: current.scope, base, change: {files: {}}};
    for (const token of [undefined, old.token]) {
      const stale = {...submission, ...(token && {claimToken: token}), requestId: "stale-" + token};
      assert.equal((await first.check(stale)).verdict, "fail");
      assert.equal((await first.submit(stale)).kind, "reject");
    }
    await assert.rejects(first.checkpoint({...request, scope: old.scope, token: old.token, head: base}), /stale claim token/);
    assert.equal(await first.release({...request, scope: old.scope, token: old.token}), false);
    const landed = await second.submit({...submission, claimToken: current.token});
    assert.equal(landed.kind, "land");
    assert.equal(landed.records[0]?.queueItem, "231");
    assert.deepEqual(await second.submit({...submission, claimToken: current.token}), {...landed, replayed: true});
    const next = await first.claimNext({...request, items: [{...items[0]!, expects:"Reworded"}, items[1]!]});
    assert.equal(next.status, "claimed");
    assert.equal(next.item.id, "232");
  });

  it("never reopens an item completed between selection and acquisition", async () => {
    const {who, base, first, second, store} = setup();
    const request = {goal: "work", actor: who.ana, items, why: "review"};
    store.duringWrite = async () => {
      const winner = await second.claimNext(request);
      assert.equal(winner.status, "claimed");
      assert.equal((await second.submit({goal: "work", scope: winner.scope, claimToken: winner.token,
        base, change: {files: {}}, actor: who.ana, requestId: "race", why: "complete"})).kind, "land");
    };
    const next = await first.claimNext(request);
    assert.equal(next.status, "claimed");
    assert.equal(next.item.id, "232");
    assert.equal((await first.claimNext({...request, items: [items[0]!]})).status, "empty");
  });
});
