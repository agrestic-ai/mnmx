import { it } from "node:test";
import assert from "node:assert/strict";
import { chain, evidence, rig } from "./testing/fixture.ts";

for (const operation of ["check", "submit"] as const) {
  it(`${operation} keeps one policy snapshot across a concurrent reload [submit#no-self-grading]`, async () => {
    const { engine, store, who, base } = rig();
    const change = { files: { "new.ts": "new" } };
    const candidate = await store.candidate("checkout", base, base, change);
    const originalLock = engine.resolve("checkout").lock;
    const createCandidate = store.candidate.bind(store);
    let reloaded = false;
    store.candidate = async (...args) => {
      const head = await createCandidate(...args);
      if (!reloaded) {
        reloaded = true;
        engine.reload(chain({ coverageMin: 95 }));
      }
      return head;
    };
    const request = { goal: "checkout", requestId: "before-reload", base, change, actor: who.ana, why: "w", inputs: evidence(who.runner, candidate, 90) };
    if (operation === "check") {
      const preview = await engine.check(request);
      assert.equal(preview.verdict, "pass");
      assert.equal(preview.locks.checkout, originalLock);
    } else {
      const outcome = await engine.submit(request);
      assert.equal(outcome.kind, "land");
      assert.equal(outcome.records[0]!.lock, originalLock);
    }
    const later = await engine.check({ ...request, requestId: "after-reload" });
    assert.equal(later.verdict, "fail");
    assert.equal(later.locks.checkout, engine.resolve("checkout").lock);
    assert.notEqual(later.locks.checkout, originalLock);
  });
}
