import { readFile, writeFile } from "node:fs/promises";

import { scopedPriorities } from "./catalog-goals.mjs";
import { loadCuratedProjects } from "./curated-sources.mjs";

const root = new URL("../../", import.meta.url);
async function json(path) {
  return JSON.parse(await readFile(new URL(path, root), "utf8"));
}

const { projects } = await json("testbed/registry.json");
const catalog = [];
for (const { id, summary, suites } of projects) {
  const dir = `testbed/projects/${id}`;
  const definitions = await json(`${dir}/goals/goals.json`);
  const goals = definitions.map(({ id, statement, acceptance, serves, dependsOn, context }) =>
    ({ id, statement, acceptance, serves, dependsOn, parent: context?.parent, priorities: scopedPriorities({ id, context }) }));
  const evaluations = [];
  let registered = 0;
  for (const suite of suites) {
    const cases = await json(`${dir}/validation/${suite.cases}`);
    registered += cases.length;
    if (["visible", "stable", "breadth", "browser"].includes(suite.id)) {
      for (const { id, goalId, entryId, scenario, description } of cases) {
        evaluations.push({ id, goalId, entryId, description: scenario || description });
      }
    }
  }
  const { baselineValidation } = await json(`${dir}/mnmx-log/import.json`);
  const projectGoal = goals.find(g => g.id === id + ".context.charter" || g.id === id)?.id;
  catalog.push({ projectGoal, key: "testbed/" + id, name: id, summary, goals, registered, evaluations, baseline: baselineValidation });
}

catalog.push(...await loadCuratedProjects(await json("scripts/website/curated-sources.json")));

// A local classic script also loads when a visitor opens the checkout via file://.
const data = "window.mnmxTestbed = " + JSON.stringify(catalog, null, 1) + ";\n";
const output = new URL("website/explorer/testbed.js", root);
if (process.argv.includes("--check")) {
  if (await readFile(output, "utf8") !== data) throw Error("Run node scripts/website/testbed-catalog.mjs to update the explorer.");
} else {
  await writeFile(output, data);
}
