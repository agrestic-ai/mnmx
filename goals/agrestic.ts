import { goal } from "./define.ts";

/**
 * The project: a goal with a workspace. It serves the principles it exists
 * for, and every goal that says what the package must do governs it, so a
 * change lands only when each of their holds passes.
 */
export default goal({
  id: "agrestic",
  statement:
    "Agrestic is a goal & compliance engine, published as the TypeScript package @agrestic/engine. " +
    "The fundamental unit is the goal; principles, constraints, objectives, policy packages and projects are all goals " +
    "that fill in different fields. The engine keeps goals, evidence and history, and decides what may land. " +
    "It needs nothing else except a record of what happened and one way to change things.",
  workspace: "main",
  serves: [
    "goal.loops",
    "constraints",
    "recoverable",
    "compliance.monitored",
    "attributed",
    "atomic",
    "policy.as.goals",
    "data.over.time",
    "code.story",
  ],
  governedBy: [
    "goal.unit",
    "graph",
    "submit",
    "claims",
    "records",
    "inputs.attested",
    "series",
    "judges",
    "git.truth",
    "api.surface",
    "publishable",
    "deps.none",
    "build.typecheck",
    "build.tests",
  ],
});
