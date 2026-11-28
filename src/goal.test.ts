import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { acceptanceInput, agent, approval, demonstrated, describe as summarize, facets, goal, GoalError, measure, measureKey } from "./goal.ts";
import { GoalGraph } from "./graph.ts";
import { resolve } from "./resolve.ts";
import { COVERAGE, LICENSES } from "./testing/fixture.ts";

const review = { nextReview: { at: "2026-12-01T00:00:00.000Z" } };

describe("goal", () => {
  it("infers the measure kind from its fields [goal.unit#measure-kinds]", () => {
    const q = goal({ id: "q", statement: "s", owner: "op:a", measure: COVERAGE, ...review });
    const c = goal({ id: "c", statement: "s", owner: "op:a", measure: LICENSES, ...review });
    const a = goal({ id: "a", statement: "s", owner: "op:a", measure: approval(["op:sec"]), hold: true, ...review });
    assert.equal(q.measure?.kind, "quantity");
    assert.equal(c.measure?.kind, "check");
    assert.equal(a.measure?.kind, "approval");
    assert.deepEqual(a.hold, {});
  });

  const reliability = () =>
    goal({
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

  it("carries a hold, a target and a judge on one goal [goal.unit#facets]", () => {
    const g = reliability();
    assert.deepEqual(facets(g), ["hold", "achieve", "aspire"]);
    assert.deepEqual(g.hold, { min: 99.5 });
    assert.equal(g.target, 99.9);
    assert.equal(g.judge?.id, "reviewer");
    assert.deepEqual(g.criteria?.scale, { 1: "bad", 5: "good" });
    assert.deepEqual(facets(goal({ id: "plain", statement: "s", owner: "op:a", ...review })), []);
  });

  it("summarizes a goal hold first, in capitals [goal.unit#hold-first]", () => {
    assert.match(summarize(reliability()), /^reliability \[active\] HOLD min 99.5 · target 99.9% · judged by reviewer — The service stays up\.$/);
    const aimed = goal({ id: "aimed", statement: "s", owner: "op:a", target: 90, measure: COVERAGE, ...review });
    assert.doesNotMatch(summarize(aimed), /HOLD/);
    assert.match(summarize(goal({ id: "plain", statement: "s", owner: "op:a", ...review })), /^plain \[active\] statement only — s$/);
  });

  it("gates only on mechanical measures [goal.unit#mechanical-gate]", () => {
    assert.throws(
      // @ts-expect-error a hold needs a measure
      () => goal({ id: "x", statement: "s", owner: "op:a", hold: { min: 1 }, judge: agent({ id: "reviewer", model: "m", prompt: "p" }), ...review }),
      (e: Error) => e instanceof GoalError && /judge cannot gate/.test(e.message),
    );
    const score = { from: "judge:code.story", version: 1, unit: "score", value: (s: { score: number }) => s.score };
    assert.throws(() => goal({ id: "x", statement: "s", owner: "op:a", measure: score, hold: { min: 3 }, ...review }), /only mechanical measures gate/);
    assert.deepEqual(goal({ id: "x", statement: "s", owner: "op:a", measure: approval(["op:sec"]), hold: true, ...review }).hold, {});
  });

  it("refuses a target without a quantity [goal.unit#typed-facets]", () => {
    // @ts-expect-error a target needs a quantity
    assert.throws(() => goal({ id: "x", statement: "s", owner: "op:a", target: 1, measure: LICENSES, ...review }), /needs a quantity/);
  });

  it("gives every live goal a state and a next review [goal.unit#lifecycle]", () => {
    const base = { id: "x", statement: "s", owner: "op:a" };
    assert.equal(goal({ ...base, ...review }).state, "active");
    for (const state of ["active", "waiting", "blocked"] as const) assert.throws(() => goal({ ...base, state }), /needs a next review/);
    for (const state of ["finished", "stopped"] as const) assert.equal(goal({ ...base, state }).state, state);
    assert.deepEqual(goal({ ...base, state: "waiting", nextReview: { on: "release" } }).nextReview, { on: "release" });
    assert.deepEqual(goal({ ...base, state: "blocked", nextReview: { evidence: "a security sign-off" } }).nextReview, { evidence: "a security sign-off" });
    assert.throws(() => goal({ ...base, nextReview: { at: "2026-13-45" } }), /not a timestamp/);
    assert.throws(() => goal({ ...base, nextReview: { on: " " } }), /names the event/);
  });

  it("refuses bounds and targets no value can meet, and an edge named twice", () => {
    const base = { id: "x", statement: "s", owner: "op:a", ...review };
    assert.throws(() => goal({ ...base, hold: { min: 5, max: 1 }, measure: COVERAGE }), /no value satisfies/);
    assert.throws(() => goal({ ...base, measure: COVERAGE, hold: { min: Number.NaN } }), /not a finite number/);
    assert.throws(() => goal({ ...base, measure: COVERAGE, target: Infinity }), /not a finite number/);
    assert.throws(() => goal({ ...base, serves: ["p", "p"] }), /twice/);
  });

  it("requires ids that can be git ref components [goal.unit#ref-ids]", () => {
    for (const id of ["has space", "a..b", ".hidden", "trailing.", "x.lock", "team/checkout", "tilde~1", "-dash"]) {
      assert.throws(() => goal({ id, statement: "s", owner: "op:a", ...review }), /not a valid git ref component/);
    }
    for (const id of ["code.story", "api-surface", "team.checkout_v2"]) goal({ id, statement: "s", owner: "op:a", ...review });
  });

  it("types each hold against its measure [goal.unit#typed-facets]", () => {
    const loose = { id: "x", statement: "s", owner: "op:a", ...review };
    // @ts-expect-error a check takes a choice, not a threshold
    assert.throws(() => goal({ ...loose, measure: LICENSES, hold: { min: 1 } }), /needs a `choice`/);
    // @ts-expect-error a quantity takes a threshold, not a choice
    assert.throws(() => goal({ ...loose, measure: COVERAGE, hold: { choice: 1 } }), /needs `min` or `max`/);
    // @ts-expect-error an approval has nothing to tune
    assert.throws(() => goal({ ...loose, measure: approval(["op:sec"]), hold: { min: 1 } }), /nothing to tune/);
    // @ts-expect-error the choice has the type the check reads
    goal({ ...loose, measure: LICENSES, hold: { choice: 3 } });
  });

  it("refuses a judgment-sourced hold when the goal is defined, not first at resolution [goal.unit#judgment-provenance]", () => {
    const score = { from: "judgment:code.story", version: 1, unit: "score", value: (s: { score: number }) => s.score };
    assert.throws(() => goal({ id: "x", statement: "s", owner: "op:a", measure: score, hold: { min: 3 }, ...review }), /judgment evidence/);
    goal({ id: "x", statement: "s", owner: "op:a", measure: score, target: 4, ...review });
  });

  it("keeps critique guidance optional and independent of facets [goal.unit#critique]", () => {
    const spec = { id: "x", statement: "s", owner: "op:a", ...review };
    assert.equal(Object.hasOwn(goal(spec), "critique"), false);
    const g = goal({ ...spec, critique: "Where do callers need help?" });
    assert.equal(g.critique, "Where do callers need help?");
    assert.deepEqual(facets(g), []);
    for (const invalid of [null, false, "  "]) {
      assert.throws(() => goal({ ...spec, critique: invalid as string }), /critique/);
      assert.throws(() => new GoalGraph([{ ...g, critique: invalid as string }]), /critique/);
    }
  });

  it("keys acceptance entries by id and refuses malformed ones [goal.unit#acceptance]", () => {
    const base = { id: "x", statement: "s", owner: "op:a" };
    assert.throws(() => goal({ ...base, ...review, acceptance: { a: "a", b: "" } }), /nonempty/);
    assert.throws(() => goal({ ...base, ...review, acceptance: { a: "a", b: "a" } }), /listed twice/);
    for (const id of ["Lock", "two words", "trailing-", "x#y"]) {
      assert.throws(() => goal({ ...base, ...review, acceptance: { [id]: "a" } }), /lowercase words joined by hyphens/);
    }
    assert.deepEqual(goal({ ...base, ...review, acceptance: { lock: "a", "no-write": "b" } }).acceptance, { lock: "a", "no-write": "b" });
    assert.deepEqual(goal({ ...base, ...review }).acceptance, {});
  });

  it("holds on acceptance entries no passing test demonstrates [goal.unit#demonstrated]", () => {
    const g = goal({
      id: "claims",
      statement: "s",
      owner: "op:a",
      acceptance: { lock: "A claim is a lock.", expiry: "Expiry ends authority.", scopes: "Scopes are ref components." },
      hold: { max: 1 },
      target: 0,
      measure: demonstrated,
      ...review,
    });
    assert.equal(g.measure?.kind, "quantity");
    assert.equal(g.measure?.from, acceptanceInput("claims"));
    assert.equal(measureKey(g.measure!), "artifact:acceptance.claims@1 undemonstrated");
    const count = (g.measure as { value: (x: { demonstrated: string[] }) => number }).value;
    assert.equal(count({ demonstrated: ["lock", "expiry", "unknown"] }), 1);
    assert.equal(count({ demonstrated: [] }), 3);
    assert.match(summarize(g), /HOLD max 1 · target 0 undemonstrated/);

    assert.throws(() => goal({ id: "x", statement: "s", owner: "op:a", measure: demonstrated, hold: { max: 0 }, ...review }), /there are none/);
    // @ts-expect-error a count takes a threshold
    assert.throws(() => goal({ id: "x", statement: "s", owner: "op:a", acceptance: { a: "a" }, measure: demonstrated, hold: { choice: 1 }, ...review }), /needs `min` or `max`/);
    assert.throws(() => measure(demonstrated), /built by `goal`/);
  });

  it("shares fields across a goal set, with each goal's own value winning [goal.unit#defaults]", () => {
    const mine = goal.with({ owner: "op:kyle", ...review });
    const a = mine({ id: "a", statement: "s" });
    const b = mine({ id: "b", statement: "s", owner: "op:ana", measure: COVERAGE, hold: { min: 80 } });
    assert.equal(a.owner, "op:kyle");
    assert.deepEqual(a.nextReview, review.nextReview);
    assert.equal(b.owner, "op:ana");
    // @ts-expect-error defaults keep the facet types
    assert.throws(() => mine({ id: "c", statement: "s", measure: LICENSES, hold: { min: 1 } }), /needs a `choice`/);
    const reviewed = goal.with(review);
    // @ts-expect-error a default that is not given is still required
    assert.throws(() => reviewed({ id: "d", statement: "s" }), /accountable owner/);
  });

  it("is owned by a person, team or role, never an agent, runner or bare name [goal.unit#owner]", () => {
    for (const owner of ["op:ana", "team:checkout", "role:security-council"]) assert.equal(goal({ id: "g", statement: "s", owner, ...review }).owner, owner);
    for (const owner of ["agent:builder@model/prompt", "runner:ci", "engine:main", "ana", "op:", "team:has space"]) {
      assert.throws(() => goal({ id: "g", statement: "s", owner, ...review }), /cannot be accountable/);
    }
  });

  it("takes the harness's word for what an artifact is, and gates on it [goal.unit#harness-classifies]", () => {
    // A score a model produced, attested as an artifact, is an artifact: the engine reads where an input comes from, never its payload.
    const scored = { from: "artifact:review.findings", version: 1, unit: "findings", value: (x: { model: string; findings: number }) => x.findings };
    const g = goal({ id: "review", statement: "s", owner: "op:a", hold: { max: 0 }, measure: scored, ...review });
    const [o] = resolve(new GoalGraph([g]), "review").obligations;
    assert.equal(o!.definition.kind, "quantity");
    assert.deepEqual(o!.bound, { max: 0 });
    assert.throws(() => goal({ id: "review", statement: "s", owner: "op:a", hold: { max: 0 }, measure: { ...scored, from: "judge:review.findings" }, ...review }), /judgment evidence/);
  });

  it("identifies a measure by definition, version and unit [goal.unit#measure-identity]", () => {
    assert.equal(measureKey({ kind: "quantity", ...COVERAGE }), "artifact:coverage.changed@2 %");
    assert.equal(measureKey({ kind: "check", ...LICENSES }), "artifact:licenses@1");
  });
});
