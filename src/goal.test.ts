import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { agent, approval, describe as summarize, facets, goal, GoalError, measureKey } from "./goal.ts";
import { COVERAGE, LICENSES } from "./testing/fixture.ts";

const review = { nextReview: { at: "2026-12-01T00:00:00.000Z" } };

describe("goal", () => {
  it("infers the measure kind from its fields", () => {
    const q = goal({ id: "q", statement: "s", owner: "op:a", measure: COVERAGE, ...review });
    const c = goal({ id: "c", statement: "s", owner: "op:a", measure: LICENSES, ...review });
    const a = goal({ id: "a", statement: "s", owner: "op:a", measure: approval(["op:sec"]), hold: true, ...review });
    assert.equal(q.measure?.kind, "quantity");
    assert.equal(c.measure?.kind, "check");
    assert.equal(a.measure?.kind, "approval");
    assert.deepEqual(a.hold, {});
  });

  it("can carry all three facets, hold first", () => {
    const g = goal({
      id: "reliability",
      statement: "The service stays up.",
      owner: "team:sre",
      hold: { min: 99.5 },
      target: 99.9,
      measure: { from: "artifact:availability", version: 1, unit: "%", value: (x: { pct: number }) => x.pct },
      judge: agent({ id: "reviewer", model: "m", prompt: "./j.md" }),
      criteria: { prompt: "./criteria.md", scale: { 1: "bad", 5: "good" } },
      ...review,
    });
    assert.deepEqual(facets(g), ["hold", "achieve", "aspire"]);
    assert.match(summarize(g), /^reliability \[active\] HOLD min 99.5 · target 99.9% · judged by reviewer/);
  });

  it("refuses a hold without a mechanical measure", () => {
    assert.throws(
      () => goal({ id: "x", statement: "s", owner: "op:a", hold: { min: 1 }, judge: agent({ id: "reviewer", model: "m", prompt: "p" }), ...review }),
      (e: Error) => e instanceof GoalError && /judge cannot gate/.test(e.message),
    );
  });

  it("refuses a target without a quantity", () => {
    assert.throws(() => goal({ id: "x", statement: "s", owner: "op:a", target: 1, measure: LICENSES, ...review }), /needs a quantity/);
  });

  it("refuses an unsatisfiable threshold and a live goal with no review", () => {
    assert.throws(() => goal({ id: "x", statement: "s", owner: "op:a", hold: { min: 5, max: 1 }, measure: COVERAGE, ...review }), /no value satisfies/);
    assert.throws(() => goal({ id: "x", statement: "s", owner: "op:a" }), /needs a next review/);
    assert.equal(goal({ id: "x", statement: "s", owner: "op:a", state: "finished" }).state, "finished");
  });

  it("requires ids that can be git ref components", () => {
    for (const id of ["has space", "a..b", ".hidden", "trailing.", "x.lock", "team/checkout", "tilde~1", "-dash"]) {
      assert.throws(() => goal({ id, statement: "s", owner: "op:a", ...review }), /not a valid git ref component/);
    }
    for (const id of ["code.story", "api-surface", "team.checkout_v2"]) goal({ id, statement: "s", owner: "op:a", ...review });
  });

  it("identifies a measure by definition, version and unit", () => {
    assert.equal(measureKey({ kind: "quantity", ...COVERAGE }), "artifact:coverage.changed@2 %");
    assert.equal(measureKey({ kind: "check", ...LICENSES }), "artifact:licenses@1");
  });
});
