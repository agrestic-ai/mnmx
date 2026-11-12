import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { goal, type Goal } from "./goal.ts";
import { GoalGraph } from "./graph.ts";
import { loosenings, resolve, ResolutionError } from "./resolve.ts";
import { changed, lockfile } from "./lock.ts";
import { chain, COVERAGE, LICENSES } from "./testing/fixture.ts";

const review = { nextReview: { at: "2026-12-01T00:00:00.000Z" } };

describe("resolve", () => {
  it("follows governs edges transitively, root first [graph#resolution]", () => {
    const r = resolve(new GoalGraph(chain()), "checkout");
    assert.deepEqual(r.chain, ["base", "ts-style", "coverage", "checkout"]);
    assert.deepEqual(r.obligations.map((o) => o.imposedBy).sort(), ["base", "ts-style"], "both roots' bounds reach the workspace two levels down");
  });

  it("passes a policy package's adopted holds to every goal below it, with no handshake [graph#policy]", () => {
    const tests = goal({ id: "tests", statement: "Tests pass.", owner: "team:platform", hold: { max: 0 }, measure: { from: "artifact:tests", version: 1, unit: "failing", value: (t: { failed: number }) => t.failed }, ...review });
    const policy = goal({ id: "ts.package", statement: "What a TypeScript package holds.", owner: "team:platform", governedBy: ["tests", "base"], ...review });
    const service = goal({ id: "service", statement: "s", owner: "op:ana", governedBy: ["ts.package"], workspace: "service", ...review });
    const base = chain().find((g) => g.id === "base")!;
    const r = resolve(new GoalGraph([base, tests, policy, service]), "service");
    assert.deepEqual(r.obligations.map((o) => o.imposedBy).sort(), ["base", "tests"]);
    assert.deepEqual(resolve(new GoalGraph([base, tests, policy, { ...service, governedBy: [] }]), "service").obligations, [], "nothing applies until the edge is in the goal files");
  });

  it("merges two bounds only when they are the same measure [graph#same-measure]", () => {
    const cov = (r: ReturnType<typeof resolve>) => r.obligations.filter((o) => o.measure.startsWith(COVERAGE.from));
    const same = cov(resolve(new GoalGraph(chain()), "checkout"));
    assert.equal(same.length, 1);
    assert.deepEqual(same[0]!.bound, { min: 85 });

    const v3 = { ...COVERAGE, version: 3 };
    const apart = chain().map((g) => (g.id === "coverage" ? goal({ id: "coverage", statement: g.statement, owner: g.owner, governedBy: g.governedBy, hold: { min: 85 }, measure: v3, ...review }) : g));
    const both = cov(resolve(new GoalGraph(apart), "checkout"));
    assert.deepEqual(both.map((o) => [o.measure, o.bound]), [
      ["artifact:coverage.changed@2 %", { min: 80 }],
      ["artifact:coverage.changed@3 %", { min: 85 }],
    ]);
  });

  it("names the goal whose bound binds: the last to tighten it [goal.unit#binding-goal]", () => {
    const cov = resolve(new GoalGraph(chain()), "checkout").obligations.find((o) => o.measure.startsWith(COVERAGE.from))!;
    assert.equal(cov.imposedBy, "ts-style");
    assert.deepEqual(cov.tightenedBy, ["coverage"]);
    assert.equal(cov.boundBy, "coverage");
    const lic = resolve(new GoalGraph(chain()), "checkout").obligations.find((o) => o.measure.startsWith(LICENSES.from))!;
    assert.equal(lic.boundBy, "base", "an untightened bound binds as its imposer set it");
  });

  it("refuses a looser threshold than one inherited, unless the imposer opened it [graph#authority]", () => {
    const goals = chain({ coverageMin: 70 });
    assert.throws(() => resolve(new GoalGraph(goals), "checkout"), (e: Error) => e instanceof ResolutionError && /cannot loosen a bound imposed by ts-style/.test(e.message) && /ts-style vs coverage/.test(e.message));

    const open = goals.map((g) => (g.id === "ts-style" ? { ...g, hold: { min: 80, open: true } } : g));
    const cov = resolve(new GoalGraph(open), "checkout").obligations.find((o) => o.measure.startsWith(COVERAGE.from))!;
    assert.deepEqual(cov.bound, { min: 70 });
    assert.equal(cov.imposedBy, "coverage");
    assert.equal(cov.delegatedBy, "ts-style");
  });

  it("keeps a governing goal's choice unless it is open [graph#choice-fixed]", () => {
    const lenient = goal({ id: "lenient", statement: "s", owner: "op:a", governedBy: ["base"], hold: { choice: ["GPL-3.0"] }, measure: LICENSES, workspace: "w", ...review });
    assert.throws(() => resolve(new GoalGraph([...chain(), lenient]), "lenient"), (e: Error) => e instanceof ResolutionError && /choice is fixed by base \(base vs lenient\)/.test(e.message));

    const opened = chain().map((g) => (g.id === "base" ? { ...g, hold: { choice: ["MIT", "Apache-2.0"], open: true } } : g));
    const lic = resolve(new GoalGraph([...opened, lenient]), "lenient").obligations.find((o) => o.measure.startsWith(LICENSES.from))!;
    assert.deepEqual(lic.bound, { choice: ["GPL-3.0"] });
    assert.equal(lic.delegatedBy, "base");
  });

  it("stops resolution on bounds no value satisfies, naming both goals [graph#conflicts]", () => {
    const cap = goal({ id: "cap", statement: "s", owner: "op:a", hold: { max: 50 }, measure: COVERAGE, ...review });
    const w = goal({ id: "w", statement: "s", owner: "op:a", governedBy: ["cap"], hold: { min: 80 }, measure: COVERAGE, workspace: "w", ...review });
    assert.throws(
      () => resolve(new GoalGraph([cap, w]), "w"),
      (e: Error) => e instanceof ResolutionError && e.conflicts.length === 1 && /no value satisfies min 80 and max 50/.test(e.message) && /cap vs w/.test(e.message),
    );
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

  it("detects a loosening as a diff of resolved rules, in resolutions and lockfiles alike [graph#lockfile]", () => {
    const before = resolve(new GoalGraph(chain({ coverageMin: 90 })), "checkout");
    const after = resolve(new GoalGraph(chain({ coverageMin: 85 })), "checkout");
    const diff = loosenings(before, after);
    assert.equal(diff.length, 1);
    assert.deepEqual(diff[0]!.from, { min: 90 });
    assert.deepEqual(diff[0]!.to, { min: 85 });
    assert.deepEqual(loosenings(after, before), []);

    const locked = lockfile(new GoalGraph(chain({ coverageMin: 90 })));
    const relocked = lockfile(new GoalGraph(chain({ coverageMin: 85 })));
    assert.deepEqual(Object.keys(locked.goals), ["checkout"], "the lockfile pins every workspace goal");
    assert.deepEqual(changed(locked, relocked), ["checkout"]);
    assert.deepEqual(loosenings(locked.goals["checkout"]!, relocked.goals["checkout"]!), diff.map((d) => ({ ...d })));
  });

  it("reports newly delegated threshold authority as a loosening [graph#lockfile]", () => {
    const before = resolve(new GoalGraph(chain()), "checkout");
    const after = { ...before, obligations: before.obligations.map(o => ({ ...o, bound: { ...o.bound, open: true } })) };
    assert.ok(loosenings(before, after).some(o => 'min' in o.from));
    assert.deepEqual(loosenings(after, before), []);
  });

  it("carries purpose up serves edges and obligations down governs edges [graph#edges]", () => {
    const policy = goal({ id: "policy", statement: "Changed code is covered.", owner: "team:platform", hold: { min: 80 }, measure: COVERAGE, ...review });
    const purpose = goal({ id: "purpose", statement: "Changes are safe to ship.", owner: "team:platform", ...review });
    const service = goal({ id: "service", statement: "The service ships.", owner: "op:ana", serves: ["purpose", "policy"], governedBy: ["policy"], ...review });
    const helper = goal({ id: "helper", statement: "A helper exists for the policy.", owner: "op:ana", serves: ["policy"], ...review });
    const graph = new GoalGraph([policy, purpose, service, helper]);

    assert.deepEqual(graph.serves("service").map((g) => g.id), ["purpose", "policy"], "serves points up: why the service exists");
    assert.deepEqual(graph.servedBy("policy").map((g) => g.id), ["service", "helper"], "feedback reaches the policy from what serves it");
    assert.deepEqual(graph.governs("policy").map((g) => g.id), ["service"], "governs points down: where the policy applies");
    assert.deepEqual(graph.governedBy("service").map((g) => g.id), ["policy"]);
    assert.deepEqual(graph.below("purpose").map((g) => g.id), ["service"], "feedback reaches what the work is for");
    assert.deepEqual(graph.below("policy").map((g) => g.id), ["helper", "service"]);
    assert.deepEqual(new GoalGraph(chain()).governed("base").map((g) => g.id), ["checkout", "coverage", "ts-style"], "a policy's bounds reach every goal below it");

    assert.deepEqual(resolve(graph, "service").obligations.map((o) => o.boundBy), ["policy"], "obligations flow down governs");
    assert.deepEqual(resolve(graph, "helper").obligations, [], "serving a goal imposes nothing");
    assert.deepEqual(resolve(graph, "purpose").obligations, [], "nor does being served");
  });

  it("rejects cycles and edges to unknown goals, naming the goals involved [graph#acyclic]", () => {
    assert.throws(() => new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", governedBy: ["b"], ...review }), goal({ id: "b", statement: "s", owner: "op:o", governedBy: ["a"], ...review })]), /governs cycle: a → b → a/);
    assert.throws(() => new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", serves: ["b"], ...review }), goal({ id: "b", statement: "s", owner: "op:o", serves: ["a"], ...review })]), /serves cycle: a → b → a/);
    assert.throws(() => new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", serves: ["a"], ...review })]), /serves cycle: a → a/);
    const ring = (edge: "serves" | "governedBy") => ["a", "b", "c"].map((id, i, ids) => goal({ id, statement: "s", owner: "op:o", [edge]: [ids[(i + 1) % 3]!], ...review }));
    assert.throws(() => new GoalGraph(ring("serves")), /serves cycle: a → b → c → a/);
    assert.throws(() => new GoalGraph(ring("governedBy")), /governs cycle: a → b → c → a/);
    // Opposite edges of different kinds are not a cycle: a serves b while b is governed by a.
    new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", serves: ["b"], ...review }), goal({ id: "b", statement: "s", owner: "op:o", governedBy: ["a"], ...review })]);
    assert.throws(() => new GoalGraph([goal({ id: "a", statement: "s", owner: "op:o", serves: ["nope"], ...review })]), /unknown goal "nope"/);
  });
});
