import assert from "node:assert/strict";
import { it } from "node:test";
import { acceptanceInput, goal } from "./goal.ts";
import { acceptanceWithExamples, compatibilitySlice } from "@agrestic/engine/stdlib";

const accountability = { owner: "team:compatibility", nextReview: { on: "release" } };

it("adds ordered dlv boundary examples to one scalar behavior without changing evidence IDs", () => {
  const rule = "An empty array path returns the root exactly, even when a fallback is supplied.";
  const text = acceptanceWithExamples(rule, [
    { scenario: 'dlv(undefined, [], "fallback")', result: "undefined" },
    { scenario: 'dlv(null, [], "fallback")', result: "null" },
  ]);
  assert.equal(text, [
    rule,
    "",
    "Examples",
    '- dlv(undefined, [], "fallback") → undefined',
    '- dlv(null, [], "fallback") → null',
  ].join("\n"));

  const slice = compatibilitySlice({
    project: "dlv",
    scope: "README.md",
    focus: "Preserve lookup and fallback behavior.",
    ...accountability,
    behaviors: { "empty-path": text },
  });
  const spec = slice.goals.find(entry => entry.id === "dlv-empty-path");
  assert.ok(spec);
  const behavior = goal(spec);
  assert.deepEqual(behavior.acceptance, { "empty-path": text });
  assert.equal(behavior.measure?.kind, "quantity");
  assert.equal(behavior.measure.from, acceptanceInput("dlv-empty-path"));
  assert.equal(behavior.measure.value({ demonstrated: [] }), 1);
  assert.equal(behavior.measure.value({ demonstrated: ["empty-path"] }), 0);
});

it("describes a stateful mitt dispatch in one entry of a grouped goal", () => {
  const text = acceptanceWithExamples(
    "Typed handlers added or removed during dispatch take effect on later dispatches.",
    [{
      scenario: 'Handlers A and B listen for "tick". On the first emit, A removes B and adds C. Emit "tick" twice.',
      result: "A and B run on the first emit. A and C run on the second.",
    }],
  );
  const acceptance = { snapshot: text, wildcard: "Typed handlers run before wildcard handlers." };
  const slice = compatibilitySlice({
    project: "mitt",
    scope: "README.md",
    focus: "Preserve synchronous event ordering.",
    ...accountability,
    goals: [{ id: "mitt-core", statement: "Preserve event dispatch behavior.", acceptance }],
  });
  const spec = slice.goals.find(entry => entry.id === "mitt-core");
  assert.ok(spec);
  const behavior = goal(spec);
  assert.deepEqual(behavior.acceptance, acceptance);
  assert.equal(behavior.measure?.kind, "quantity");
  assert.equal(behavior.measure.value({ demonstrated: ["wildcard"] }), 1);
  assert.equal(behavior.measure.value({ demonstrated: ["snapshot", "wildcard"] }), 0);
});

it("preserves a rule verbatim with zero examples and rejects blank author text", () => {
  const rule = "The lookup preserves defined values.\n";
  assert.equal(acceptanceWithExamples(rule, []), rule);
  assert.throws(() => acceptanceWithExamples(" ", []), /nonempty statement/);
  assert.throws(() => acceptanceWithExamples(rule, [{ scenario: " ", result: "0" }]), /nonempty scenario and result/);
  assert.throws(() => acceptanceWithExamples(rule, [{ scenario: "A lookup", result: "" }]), /nonempty scenario and result/);
});
