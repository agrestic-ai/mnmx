import { test } from "node:test";
import assert from "node:assert/strict";
import { goal, reviewProgress, type ProgressAttempt } from "./index.ts";
import { rig, chain, evidence } from "./testing/fixture.ts";

const asOf = "2026-12-15T00:00:00Z";
const attempts = Array.from({length: 5}, (_, i) => ({
  id: String(i), at: "2026-12-12T00:00:00Z", change: 0, available: false,
}));

test("review separates exclusion, missing evidence and inadequate progress [signals#progress]", () => {
  const report = (rows: ProgressAttempt[]) => reviewProgress({asOf, attempts: rows, minimumRate: 0.5}).windows[0]!;
  assert.deepEqual(report(attempts).reasons, ["excluded", "flat"]);
  const unknown = report(attempts.map(({id, at}) => ({id, at})));
  assert.equal(unknown.change, null);
  assert.deepEqual(unknown.reasons, ["unmeasured"]);
  for (const [change, reasons] of [[-1, ["declining"]], [1, ["below-rate"]], [3, []]] as const) {
    assert.deepEqual(report([...attempts, {id:"last", at:asOf, change, available:true}]).reasons, reasons);
  }
  assert.equal(reviewProgress({asOf, attempts, open:false}).review, false);
  assert.equal(reviewProgress({asOf, attempts:[]}).review, false);
});

test("replays have stable identities, explicit time bounds and independent windows [signals#progress]", () => {
  const prior = attempts.map(row => ({...row, at:"2026-12-08T00:00:00Z"}));
  const rows = [...prior, ...prior, {id:"future", at:"2026-12-16T01:00:00Z", change:10}];
  const result = reviewProgress({asOf, attempts:rows});
  assert.deepEqual(result.windows.map(w => w.attempts), [0, 5]);
  assert.throws(() => reviewProgress({asOf, attempts:[...rows, attempts[0]!]}), /Conflicting/);
  assert.throws(() => reviewProgress({asOf, attempts, minimumAttempts:0}), /threshold/);
});

test("engine signals count signed work once and distinguish an unmeasured parent [signals#progress]", async () => {
  const neglected = goal({id:"discovery", owner:"op:ana", statement:"New subjects can be found.",
    serves:["tests.trustworthy"], nextReview:{on:"next study"}});
  const {engine, store, who, base} = rig([...chain(), neglected]);
  let head = base;
  for (const requestId of ["a","b","c","d","e"]) {
    const change = {files: {[requestId]: requestId}};
    const candidate = await store.candidate("checkout", head, head, change);
    const result = await engine.submit({requestId, goal:"checkout", base:head, change, actor:who.ana,
      why:"improve coverage", inputs:evidence(who.runner, candidate, 86)});
    assert.notEqual(result.kind, "reject");
    if (result.kind !== "reject") head = result.head;
  }
  const coverage = await engine.signals("coverage");
  assert.deepEqual(coverage.progress.windows[0]?.reasons, ["flat"]);
  const parent = await engine.signals("tests.trustworthy");
  assert.equal(parent.progress.windows[0]?.attempts, 5);
  assert.ok(parent.withoutRecentWork.includes("discovery"));
  assert.deepEqual(parent.progress.windows[0]?.reasons, ["unmeasured"]);
});
