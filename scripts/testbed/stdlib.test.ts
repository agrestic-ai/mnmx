import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { agent, goal } from "@mnmx/engine";
import { buildTests, buildTypecheck, defineVisualLanguage, demonstratedGoal, mnmxVisualLanguage, testsFaithful, visualLanguageGoal } from "@mnmx/engine/stdlib";
import bundle from "../../testbed/projects/p-map/goals.ts";

test("p-map expands to the builder's exact goals and submission manifest", () => {
  for (const name of ["goals", "submission"] as const) {
    const path = new URL(`../../testbed/projects/p-map/goals/${name}.json`, import.meta.url);
    assert.equal(JSON.stringify(bundle[name], null, 2) + "\n", readFileSync(path, "utf8"),
      `Run npm run testbed:expand -- p-map and review ${name}.json`);
  }
});

const metadata = { owner: "op:dev", nextReview: { on: "change" } };
test("demonstrated goals inherit the owner's defaults and allow local overrides", () => {
  const owned = goal.with(metadata);
  const spec = { id: "queue", acceptance: { fifo: "Items leave in order." } };
  const draft = demonstratedGoal(spec);
  assert.equal(Object.hasOwn(draft, "owner"), false);
  const inherited = owned(draft);
  assert.equal(inherited.owner, metadata.owner);
  assert.deepEqual(inherited.nextReview, metadata.nextReview);
  const override = { owner: "team:queue", nextReview: { on: "release" } };
  const local = owned(demonstratedGoal({ ...spec, ...override }));
  assert.equal(local.owner, override.owner);
  assert.deepEqual(local.nextReview, override.nextReview);
  // @ts-expect-error A draft that omits the owner needs a factory that supplies it.
  assert.throws(() => goal(draft), /owner/);
});

test("demonstrated goals infer only unambiguous statements and measure each entry", () => {
  const base = { id: "queue", ...metadata };
  const single = demonstratedGoal({ ...base, acceptance: { fifo: "Items leave in order." } });
  assert.equal(single.statement, single.acceptance?.fifo);
  const acceptance = { ...single.acceptance, size: "Size counts queued items." };
  assert.throws(() => demonstratedGoal({ ...base, acceptance }), /statement for multiple/);
  assert.throws(() => demonstratedGoal({ ...base, acceptance: {} }), /at least one/);
  const queue = goal(demonstratedGoal({ ...base, statement: "Queue operations are observable.", acceptance }));
  assert.equal(queue.measure?.kind, "quantity");
  assert.deepEqual(queue.hold, { max: 0 });
  assert.equal(queue.measure.value({ demonstrated: ["size"] }), 1);
});

test("standard build holds and the test rubric can be adopted independently", () => {
  assert.equal(buildTypecheck().measure.value({ errors: 2 }), 2);
  const plain = buildTests().measure;
  assert.equal(plain.value({ ok: true, failed: 0 }), 0);
  assert.equal(plain.value({ ok: false, failed: 0 }), 1);
  const tagged = buildTests({ validateTags: true }).measure;
  assert.notEqual(tagged.version, plain.version);
  assert.equal(tagged.value({ ok: false, failed: 2, mistagged: ["missing"] }), 3);
  assert.throws(() => tagged.value({ ok: true, failed: 0 }), /mistagged/);
  const reviewer = agent({ id: "reviewer", model: "local", prompt: "review.md" });
  const faithful = goal({ ...testsFaithful(reviewer), ...metadata });
  assert.equal(faithful.hold, undefined);
  assert.equal(faithful.judge?.id, reviewer.id);
  assert.match(readFileSync(faithful.criteria!.prompt, "utf8"), /intended condition/);
});

test("visual language overrides compose by key and the judge sees the resolved rules", () => {
  const team = defineVisualLanguage({
    extends: mnmxVisualLanguage, id: "design.team", name: "Team",
    tokens: { accent: "#245746" }, rules: { layout: "Keep the task tools on a single rail." },
  });
  const product = defineVisualLanguage({
    extends: team, id: "design.product", name: "Product", tokens: { "space-2": "8px" },
  });
  assert.equal(product.tokens.accent, "#245746");
  assert.equal(product.tokens.paper, mnmxVisualLanguage.tokens.paper);
  assert.equal(mnmxVisualLanguage.tokens.accent, "#934b32");
  const judge = agent({ id: "designer", model: "local", prompt: "review.md" });
  const selected = goal({ ...visualLanguageGoal(product, judge), ...metadata });
  assert.equal(selected.id, "design.product");
  assert.equal(selected.acceptance["rule-layout"], team.rules.layout);
  assert.match(selected.acceptance["token-accent"]!, /#245746/);
  assert.ok(Object.isFrozen(product.rules));
  const custom = defineVisualLanguage({ id: "design.print", name: "Print", rules: { type: "Use a serif for captions." } });
  assert.deepEqual(custom.tokens, {});
  assert.deepEqual(Object.keys(custom.rules), ["type"]);
});
