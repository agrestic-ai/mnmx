import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { compatibilityReadme, compatibilitySlice } from "@agrestic/engine/stdlib";
import durableQueue from "../../testbed/projects/durable-queue/goals.ts";
import objStr from "../../testbed/projects/obj-str/goals.ts";

function builderFile(project: string, name: string) {
  return readFileSync(new URL(`../../testbed/projects/${project}/goals/${name}`, import.meta.url), "utf8");
}

function jsonFile(value: unknown) {
  return JSON.stringify(value, null, 2) + "\n";
}

test("obj-str expands to the builder's exact README, goals and submission manifest", () => {
  assert.equal(objStr.readme, builderFile("obj-str", "README.md"));
  assert.equal(jsonFile(objStr.goals), builderFile("obj-str", "goals.json"));
  assert.equal(jsonFile(objStr.submission), builderFile("obj-str", "submission.json"));
});

test("one focus declaration drives the guidance, delegation rationale and builder README", () => {
  const focus = "Retain class order when the input inherits enumerable keys.";
  const bundle = compatibilitySlice({
    project: "example",
    scope: "README.md",
    owner: "op:maintainer",
    nextReview: { on: "reviewed" },
    focus,
    goals: [
      { id: "order", acceptance: { order: "Emit keys in enumeration order." } },
      { id: "inherited", acceptance: { inherited: "Include inherited enumerable keys." } },
    ],
  });
  const contract = "# Example requirements\n\nReturn a promise and complete work within one second.";
  const readme = compatibilityReadme(bundle, contract);

  const implementation = bundle.goals.find(goal => goal.id === bundle.submission.contextParent);
  assert.equal(bundle.goals.find(goal => goal.id === "example.context.focus")?.statement, focus);
  assert.ok(implementation?.context?.adjustments?.[0]?.because.startsWith(focus));
  assert.ok(readme.startsWith(contract + "\n\n## Goal schema"));
  assert.ok(readme.includes(`Project focus: ${focus}`));
  assert.ok(readme.includes("adopts 2 behavioral goals"));
  assert.ok(readme.includes("owner is op:maintainer; review follows reviewed"));
  assert.doesNotMatch(readme, /project-prefixed|original IDs|review settings are unchanged/);
  assert.doesNotMatch(readme, /functions are synchronous|dependencies are optional|network services|index\.js|benchmark speed/i);
});

test("Durable Queue expands the full authored README into its existing goal", () => {
  assert.equal(durableQueue.goals[0]?.statement, builderFile("durable-queue", "README.md"));
  assert.equal(jsonFile(durableQueue.goals), builderFile("durable-queue", "goals.json"));
});
