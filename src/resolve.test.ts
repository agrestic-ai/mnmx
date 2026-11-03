import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { goal, type Goal } from "./goal.ts";
import { GoalGraph } from "./graph.ts";
import { loosenings, resolve, ResolutionError } from "./resolve.ts";
import { chain, COVERAGE, LICENSES } from "./testing/fixture.ts";

const review = { nextReview: { at: "2026-12-01T00:00:00.000Z" } };

describe("resolve", () => {
  it("follows governs edges root first and tightens thresholds [graph#resolution graph#policy graph#same-measure goal.unit#binding-goal]", () => {
    const r = resolve(new GoalGraph(chain()), "checkout");
    assert.deepEqual(r.chain, ["base", "ts-style", "coverage", "checkout"]);
    const cov = r.obligations.find((o) => o.measure.startsWith(COVERAGE.from))!;
    assert.deepEqual(cov.bound, { min: 85 });
    assert.equal(cov.imposedBy, "ts-style");
    assert.equal(cov.boundBy, "coverage");
    assert.deepEqual(cov.tightenedBy, ["coverage"]);
    const lic = r.obligations.find((o) => o.measure.startsWith(LICENSES.from))!;
    assert.equal(lic.imposedBy, "base");
    assert.deepEqual(lic.bound, { choice: ["MIT", "Apache-2.0"] });
  });

  it("refuses to loosen an inherited bound unless it is open [graph#authority graph#choice-fixed]", () => {
    const goals = chain({ coverageMin: 70 });
    assert.throws(() => resolve(new GoalGraph(goals), "checkout"), (e: Error) => e instanceof ResolutionError && /cannot loosen/.test(e.message));

    const open = goals.map((g) => (g.id === "ts-style" ? { ...g, hold: { min: 80, open: true } } : g));
    const r = resolve(new GoalGraph(open), "checkout");
    const cov = r.obligations.find((o) => o.measure.startsWith(COVERAGE.from))!;
    assert.deepEqual(cov.bound, { min: 70 });
    assert.equal(cov.imposedBy, "coverage");
    assert.equal(cov.delegatedBy, "ts-style");
  });

  it("keeps a choice fixed and fails loudly on a different one [graph#choice-fixed graph#conflicts]", () => {
    const goals = [
      ...chain(),
      goal({ id: "lenient", statement: "s", owner: "op:a", governedBy: ["base"], hold: { choice: ["GPL-3.0"] }, measure: LICENSES, workspace: "w", ...review }),
    ];
    assert.throws(() => resolve(new GoalGraph(goals), "lenient"), /choice is fixed by base/);
  });

  it("refuses a hold that reads a judgment, even on a goal built without goal() [goal.unit#judgment-provenance]", () => {
    const g: Goal = {
      id: "vibes",
      statement: "s",
      acceptance: {},
      owner: "op:a",
      serves: [],
      governedBy: [],
      state: "active",
      hold: { min: 4 },
      measure: { kind: "quantity", from: "judgment:tone", version: 1, unit: "pts", value: (x: number) => x },
      workspace: "w",
      ...review,
    };
    assert.throws(() => resolve(new GoalGraph([g]), "vibes"), /only mechanical measures gate/);
  });

  it("keeps the lock stable and moves it when a bound moves [graph#lockfile]", () => {
    const a = resolve(new GoalGraph(chain()), "checkout");
    const b = resolve(new GoalGraph(chain()), "checkout");
    const c = resolve(new GoalGraph(chain({ coverageMin: 90 })), "checkout");
    assert.equal(a.lock, b.lock);
    assert.notEqual(a.lock, c.lock);
  });

  it("detects a loosening as a diff of resolved rules [graph#lockfile]", () => {
    const before = resolve(new GoalGraph(chain({ coverageMin: 90 })), "checkout");
    const after = resolve(new GoalGraph(chain({ coverageMin: 85 })), "checkout");
    const diff = loosenings(before, after);
    assert.equal(diff.length, 1);
    assert.deepEqual(diff[0]!.from, { min: 90 });
    assert.deepEqual(diff[0]!.to, { min: 85 });
    assert.deepEqual(loosenings(after, before), []);
  });

  it("carries purpose up serves edges and obligations down governs edges [graph#edges graph#resolution]", () => {
    const policy = goal({ id: "policy", statement: "Changed code is covered.", owner: "team:platform", hold: { min: 80 }, measure: COVERAGE, ...review });
    const purpose = goal({ id: "purpose", statement: "Changes are safe to ship.", owner: "team:platform", ...review });
    const service = goal({ id: "service", statement: "The service ships.", owner: "op:ana", serves: ["purpose", "policy"], governedBy: ["policy"], ...review });
    const helper = goal({ id: "helper", statement: "A helper exists for the policy.", owner: "op:ana", serves: ["policy"], ...review });
    const graph = new GoalGraph([policy, purpose, service, helper]);

    assert.deepEqual(graph.serves("service").map((g) => g.id), ["purpose", "policy"], "serves points up: why the service exists");
    assert.deepEqual(graph.servedBy("policy").map((g) => g.id), ["service", "helper"], "feedback reaches the policy from what serves it");
    assert.deepEqual(graph.governs("policy").map((g) => g.id), ["service"], "governs points down: where the policy applies");
    assert.deepEqual(graph.governedBy("service").map((g) => g.id), ["policy"]);

    assert.deepEqual(resolve(graph, "service").obligations.map((o) => o.boundBy), ["policy"], "obligations flow down governs");
    assert.deepEqual(resolve(graph, "helper").obligations, [], "serving a goal imposes nothing");
    assert.deepEqual(resolve(graph, "purpose").obligations, [], "nor does being served");
  });

  it("rejects cycles and dangling references [graph#acyclic]", () => {
    assert.throws(() => new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", governedBy: ["b"], ...review }), goal({ id: "b", statement: "s", owner: "op:o", governedBy: ["a"], ...review })]), /governs cycle: a → b → a/);
    assert.throws(() => new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", serves: ["b"], ...review }), goal({ id: "b", statement: "s", owner: "op:o", serves: ["a"], ...review })]), /serves cycle: a → b → a/);
    assert.throws(() => new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", serves: ["a"], ...review })]), /serves cycle: a → a/);
    // Opposite edges of different kinds are not a cycle: a serves b while b is governed by a.
    new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", serves: ["b"], ...review }), goal({ id: "b", statement: "s", owner: "op:o", governedBy: ["a"], ...review })]);
    assert.throws(() => new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", serves: ["nope"], ...review })]), /unknown goal "nope"/);
  });
});
