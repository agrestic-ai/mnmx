import test from "node:test";
import assert from "node:assert/strict";
import { assertRecord, immutableRecord, recordHash, sign, verify, verifyChain, type Record, type Unsigned } from "./record.ts";
import { ed25519Signer, KeyRing } from "./signing.ts";

const body = (): Unsigned => ({
  prev: null, kind: "observe", head: "head", requestId: "request", goal: "goal", lock: "lock",
  actor: "op:a", onBehalfOf: "op:a", engine: "engine:a", serves: [], why: "observe", inputs: [],
  results: [{ goal: "goal", measure: { from: "artifact:a", version: 1 }, verdict: "pass", bound: { choice: { allow: ["a"] } } }],
  at: "2026-11-01T00:00:00.000Z",
});
const actor = ed25519Signer("op:a");
const engine = ed25519Signer("engine:a");
const ring = new KeyRing().add(actor.signer.id, actor.publicKey).add(engine.signer.id, engine.publicKey);

test("signed records detach and freeze nested payloads without changing their signed format", () => {
  const unsigned = body();
  const record = sign(unsigned, actor.signer, engine.signer);
  const hash = recordHash(record);
  unsigned.serves.push("changed");
  assert.deepEqual(record.serves, []);
  assert.throws(() => record.results.push(record.results[0]!), TypeError);
  assert.throws(() => { (record.results[0]!.bound as { choice: { allow: string[] } }).choice.allow.push("b"); }, TypeError);
  assert.equal(recordHash(record), hash);
  assert.equal(verify(record, ring.verify), true);
  assert.deepEqual(JSON.parse(JSON.stringify(record)), { ...body(), signature: record.signature, cosign: record.cosign });
});

test("malformed persisted records cannot be verified even with authentic signatures", () => {
  const valid = sign(body(), actor.signer, engine.signer);
  for (const patch of [{ kind: "override" }, { kind: "claim" }, { kind: "judgment" }, { results: [null] }, { serves: "goal" }, { review: [] }]) {
    const malformed = { ...valid, ...patch };
    assert.throws(() => assertRecord(malformed), /invalid record shape/);
    assert.equal(verify(malformed as Record, () => true), false);
  }
  const { head: _head, ...missingHead } = valid;
  assert.throws(() => assertRecord(missingHead), /invalid record shape/);
});

test("immutable snapshots accept JSON-like proxies and retain historical optional payloads", () => {
  const record = sign(body(), actor.signer, engine.signer);
  const proxy = new Proxy(record, {});
  const snapshot = immutableRecord(proxy);
  assert.equal(recordHash(snapshot), recordHash(record));
  const legacy = { ...record, kind: "reject" as const, expect: { outcome: "fewer incidents", observableBy: "later" } };
  assertRecord(legacy);
  assert.equal(immutableRecord(legacy).expect?.outcome, "fewer incidents");
});


test("chain verification reports malformed persisted entries without throwing", () => {
  assert.deepEqual(verifyChain([null as unknown as Record], ring.verify), { ok: false, at: 0, reason: "invalid record shape" });
});
