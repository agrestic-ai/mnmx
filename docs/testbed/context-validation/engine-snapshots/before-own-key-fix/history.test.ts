import { it } from "node:test";
import assert from "node:assert/strict";
import { History, historyState } from "./history.ts";
import { goal } from "./goal.ts";
import { landed, measured, type Record } from "./record.ts";
import { nextReview } from "./read.ts";

const g = goal({ id: "app", statement: "Ship", owner: "op:ana", nextReview: { at: "2026-12-01" } });
function land(id: string, results: Record["results"] = []): Extract<Record, { kind: "land" | "observe" }> {
  return { kind: "land", goal: "app", requestId: id, prev: null, head: id, lock: "lock", actor: "op:ana", onBehalfOf: "op:ana", engine: "engine:test", serves: [], why: "", inputs: [], results, at: "2026-11-01", signature: "", cosign: "" };
}
const pass = (goal: string): Record["results"][number] => ({ goal, measure: { from: "artifact:test", version: 1 }, verdict: "pass", bound: {} });

it("incremental transitions match independent scans after every append", () => {
  const override: Record = { ...land("override"), kind: "override", override: { holds: ["a", "b"], reason: "outage", expires: "2026-11-04", repair: "repair" }, review: { at: "2026-11-02" } };
  const records: Record[] = [
    override,
    { ...land("reject", [pass("a"), pass("b")]), kind: "reject" },
    land("partial", [pass("a")]),
    { ...land("mixed", [pass("a"), pass("b"), { ...pass("b"), verdict: "fail" }]), kind: "observe" },
    { ...land("repair", [pass("a"), pass("b")]), kind: "observe" },
    { ...land("review"), review: { on: "new evidence" } },
    land("no-review"),
  ];
  const history = new History();
  for (let i = 0; i < records.length; i++) {
    history.append(records[i]!);
    const prefix = records.slice(0, i + 1);
    const open = prefix.filter((r, at) => r.kind === "override" && !prefix.slice(at + 1).some((later) => measured(later) && r.override.holds.every((h) => {
      const results = later.results.filter((r) => r.goal === h);
      return results.length > 0 && results.every((r) => r.verdict === "pass");
    })));
    const at = prefix.findLastIndex(landed);
    const last = prefix[at];
    const review = last?.review && !prefix.slice(at + 1).some((r) => r.kind === "observe") ? last.review : g.nextReview;
    assert.deepEqual(history.open.map((o) => o.record), open);
    assert.deepEqual(history.nextReview(g), review);
    assert.deepEqual(nextReview(g, prefix), review);
    assert.deepEqual(historyState(prefix).open, history.open);
    assert.equal(history.lastMeasured, prefix.findLast(measured) ?? null);
  }
});

it("an aggregate pass cannot close an override belonging to another goal chain", () => {
  const override: Record = { ...land("override"), kind: "override", override: { holds: ["shared"], reason: "outage", expires: "2026-11-04", repair: "repair" } };
  const elsewhere = { ...land("other", [pass("shared")]), goal: "other-app" };
  assert.equal(historyState([override, elsewhere]).open.length, 1);
  assert.equal(historyState([override, elsewhere, land("repair", [pass("shared")])]).open.length, 0);
});

/** Only verified history access is needed by signals; unused writes fail loudly. */
async function signalContext(records: Record[]) {
  const { rig } = await import("./testing/fixture.ts");
  const { engine, store, who, time } = rig();
  const calls = new Map<string, number>();
  const ctx: import("./context.ts").Context<import("./store/memory.ts").Patch> = {
    graph: engine.graph, store, signer: who.engine, trust: who.keys, now: time.now,
    resolve: (id) => engine.resolve(id),
    records: async (id) => records.filter((r) => r.goal === id),
    history: async (id) => {
      const history = new History();
      for (const record of records.filter((r) => r.goal === id)) history.append(record);
      return history;
    },
    recordsFor: async (id) => {
      calls.set(id, (calls.get(id) ?? 0) + 1);
      const ids = new Set([id, ...engine.graph.governed(id).map((g) => g.id)]);
      return records.filter((r) => ids.has(r.goal));
    },
    record: async () => { throw new Error("unexpected write"); },
    commit: async () => { throw new Error("unexpected write"); },
  };
  return { ctx, calls, time };
}

it("signals reuse each aggregate while keeping reviews on the goal's own chain", async () => {
  const { signals } = await import("./signals.ts");
  const { ctx, calls, time } = await signalContext([{ ...land("review"), goal: "checkout", review: { at: "2026-11-02" } }]);
  time.tick(48);
  const signal = await signals(ctx, "tests.trustworthy");
  assert.ok(signal.rollup.overdue.includes("checkout"));
  assert.ok(!signal.rollup.overdue.includes("coverage"), "a governed workspace's review must not become the hold's review");
  assert.deepEqual([...calls.keys()].sort(), ["checkout", "coverage", "tests.trustworthy"]);
  assert.deepEqual([...calls.values()], [1, 1, 1]);
});

it("aggregate sizing and observation follow-up remain scoped to their source chain", async () => {
  const { signals } = await import("./signals.ts");
  const claim: Record = { ...land("claim"), kind: "claim", goal: "coverage", claim: { scope: "shared-name", estimate: "one day", expects: "coverage improves", expires: "2026-11-04" } };
  const expected: Record = { ...land("expected"), goal: "coverage", expect: { outcome: "coverage improves", observableBy: "2026-11-02" } };
  const foreignLand: Record = { ...land("foreign-land"), goal: "checkout", at: "2026-11-03", scope: "shared-name" };
  const foreignObserve: Record = { ...land("foreign-observe"), kind: "observe", goal: "checkout", at: "2026-11-03" };
  const foreignExpiry: Record = { ...claim, kind: "checkpoint", goal: "checkout", at: "2026-11-03", claim: { ...claim.claim, ended: "expired" } };
  const records = [claim, expected, foreignLand, foreignObserve, foreignExpiry];
  const { ctx, time } = await signalContext(records);
  time.tick(96);
  const before = await signals(ctx, "coverage");
  assert.deepEqual(before.sizing, [{ scope: "shared-name", estimate: "one day", hours: null, expired: false }]);
  assert.equal(before.followUp.unobserved.length, 1);
  records.push({ ...foreignExpiry, goal: "coverage" }, { ...foreignObserve, goal: "coverage" });
  const after = await signals(ctx, "coverage");
  assert.deepEqual(after.sizing, [{ scope: "shared-name", estimate: "one day", hours: null, expired: true }]);
  assert.deepEqual(after.followUp.unobserved, []);
});
