import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { GoalError } from "@agrestic/engine";
import { compatibilitySlice } from "@agrestic/engine/stdlib";
import pTimeout from "../../testbed/projects/p-timeout/goals.ts";
import regexparam from "../../testbed/projects/regexparam/goals.ts";

for (const [project, bundle] of [["regexparam", regexparam], ["p-timeout", pTimeout]] as const) {
  test(`${project} expands to the builder's exact goals and submission manifest`, () => {
    for (const name of ["goals", "submission"] as const) {
      const path = new URL(`../../testbed/projects/${project}/goals/${name}.json`, import.meta.url);
      assert.equal(JSON.stringify(bundle[name], null, 2) + "\n", readFileSync(path, "utf8"));
    }
  });
}

const slice = {
  project: "queue",
  scope: "README.md",
  focus: "Preserve insertion order.",
  owner: "op:dev",
  nextReview: { on: "change" },
};
const fifo = { id: "drain", acceptance: { fifo: "Values leave in insertion order." } };

test("a grouped goal can use a different ID from the slice and acceptance entry", () => {
  const bundle = compatibilitySlice({ ...slice, goals: [fifo] });
  const charter = bundle.goals[0]!;
  const behavior = bundle.goals.at(-1)!;
  assert.deepEqual(charter.context?.obligations, ["drain"]);
  assert.equal(behavior.id, "drain");
  assert.equal(behavior.statement, fifo.acceptance.fifo);
  assert.equal(behavior.acceptance?.fifo, fifo.acceptance.fifo);
  assert.equal(behavior.context?.parent, bundle.submission.contextParent);
  assert.deepEqual(behavior.serves, ["queue.context.compatibility"]);
});

test("a compatibility slice rejects ambiguous input and invalid goal definitions", () => {
  const fromUnvalidatedInput = (input: unknown) =>
    compatibilitySlice({ ...slice, ...(input as Parameters<typeof compatibilitySlice>[0]) });
  assert.throws(() => fromUnvalidatedInput({}), { name: "GoalError", message: /exactly one/ });
  assert.throws(() => fromUnvalidatedInput({ goals: [fifo], behaviors: fifo.acceptance }),
    { name: "GoalError", message: /exactly one/ });
  assert.throws(() => compatibilitySlice({ ...slice, goals: [] }), GoalError);
  assert.throws(() => fromUnvalidatedInput({ goals: Array(1) }), GoalError);
  assert.throws(() => fromUnvalidatedInput({ goals: [{ ...fifo, statement: 7 }] }), GoalError);
  assert.throws(() => compatibilitySlice({ ...slice, goals: [fifo, fifo] }), /duplicate goal id "drain"/);
  assert.throws(() => compatibilitySlice({ ...slice, goals: [{ ...fifo, id: "queue.context.charter" }] }),
    /duplicate goal id "queue.context.charter"/);
  assert.throws(() => compatibilitySlice({ ...slice, goals: [{ ...fifo, acceptance: {} }] }),
    /at least one acceptance entry/);
  assert.throws(() => compatibilitySlice({
    ...slice, goals: [{ ...fifo, acceptance: { ...fifo.acceptance, empty: "A new queue is empty." } }],
  }), /statement for multiple acceptance entries/);
});
