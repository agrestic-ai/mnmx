import test from "node:test";
import assert from "node:assert/strict";
import { ChainError, Engine } from "./engine.ts";
import { recordHash, sign, verifyChain, type Record, type Unsigned } from "./record.ts";
import { MemoryStore, type Patch } from "./store/memory.ts";
import { actors, chain, evidence, rig } from "./testing/fixture.ts";
import type { Hash } from "./hash.ts";

test("submit, latest and records expose immutable signed snapshots", async () => {
  const { who, store, base, engine } = rig();
  const change: Patch = { files: { "src/added.ts": "export const added = true;\n" } };
  const candidate = await store.candidate("checkout", base, base, change);
  const out = await engine.submit({ requestId: "immutable", goal: "checkout", base, change, actor: who.ana,
    why: "add implementation", inputs: evidence(who.runner, candidate, 92),
    expect: { outcome: "fewer incidents", observableBy: "2026-12-01T00:00:00Z" } });
  assert.equal(out.kind, "land");
  const submitted = out.records[0]!;
  const hash = recordHash(submitted);
  assert.throws(() => submitted.serves.push("corrupt"), TypeError);
  assert.throws(() => { submitted.expect!.outcome = "corrupt"; }, TypeError);
  const latest = (await engine.read("checkout")).latest!;
  assert.throws(() => { latest.results[0]!.measure.from = "corrupt"; }, TypeError);
  const records = await engine.records("checkout");
  const choice = records[0]!.results.find((result) => "choice" in result.bound)!.bound as { choice: string[] };
  assert.throws(() => choice.choice.push("corrupt"), TypeError);
  records.length = 0;
  const again = await engine.records("checkout");
  assert.equal(again.length, 1);
  assert.equal(recordHash(again[0]!), hash);
  assert.deepEqual(verifyChain(again, who.keys.verify), { ok: true });
  assert.equal((await engine.read("checkout")).latest!.expect!.outcome, "fewer incidents");
});

test("a signed malformed extension rejects atomically and can subsequently be repaired", async () => {
  const who = actors();
  class SuppliedStore extends MemoryStore {
    supplied: Record[] = [];
    override async recordHead(_goal: string): Promise<Hash | null> { return this.supplied.length ? recordHash(this.supplied.at(-1)!) : null; }
    override async records(_goal: string, after?: Hash): Promise<Record[]> {
      const index = after === undefined ? -1 : this.supplied.findIndex((record) => recordHash(record) === after);
      return this.supplied.slice(index + 1);
    }
  }
  const store = new SuppliedStore();
  const engine = new Engine<Patch>({ goals: chain(), store, signer: who.engine, trust: who.keys });
  const body = (prev: Hash | null, requestId: string): Unsigned => ({ prev, requestId, kind: "observe", head: "head", goal: "checkout",
    lock: "lock", actor: who.ana.id, onBehalfOf: who.ana.id, engine: who.engine.id, serves: [], why: "observe", inputs: [], results: [], at: "2026-11-01T00:00:00Z" });
  const first = sign(body(null, "first"), who.ana, who.engine);
  store.supplied = [first];
  assert.equal((await engine.records("checkout")).length, 1);
  const second = sign(body(recordHash(first), "second"), who.ana, who.engine);
  // Sign the invalid serialized shape directly, bypassing the producer's validation.
  const malformedBody = { ...body(recordHash(second), "bad"), kind: "override" };
  const hash = recordHash(malformedBody as Unsigned);
  const malformed = { ...malformedBody, signature: who.ana.sign(hash), cosign: who.engine.sign(hash) } as Record;
  store.supplied = [first, second, malformed];
  await assert.rejects(engine.records("checkout"), (error: unknown) => error instanceof ChainError && error.at === 2 && /invalid record shape/.test(error.message));
  store.supplied = [first, second];
  assert.deepEqual((await engine.records("checkout")).map((record) => record.requestId), ["first", "second"]);
});
