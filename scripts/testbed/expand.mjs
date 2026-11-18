/** Materialize a project's authored inputs for the existing builder. */
import { existsSync, writeFileSync } from "node:fs";
import { GoalGraph, goal } from "../../src/index.ts";

const [project, ...extra] = process.argv.slice(2);
if (!project || !/^[a-z0-9-]+$/.test(project) || extra.length) {
  throw new Error("Usage: npm run testbed:expand -- PROJECT");
}
const base = new URL(`../../testbed/projects/${project}/`, import.meta.url);
const { default: bundle } = await import(new URL("goals.ts", base).href);
const submissionPath = new URL("goals/submission.json", base);
if (bundle.submission === undefined && existsSync(submissionPath)) {
  throw new Error(`Remove the stale submission manifest for "${project}" before expanding its standalone goals`);
}
new GoalGraph(bundle.goals.map(spec => goal(spec)));
writeFileSync(new URL("goals/goals.json", base), JSON.stringify(bundle.goals, null, 2) + "\n");
if (bundle.submission !== undefined) {
  writeFileSync(submissionPath, JSON.stringify(bundle.submission, null, 2) + "\n");
}
if (bundle.readme !== undefined) {
  writeFileSync(new URL("goals/README.md", base), bundle.readme);
}
