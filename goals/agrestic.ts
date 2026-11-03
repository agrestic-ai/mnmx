import { goal } from "./define.ts";

/**
 * The project: a goal with a workspace. It exists for the build plan's phases,
 * and it adopts the TypeScript package policy and every goal that says what
 * the package must do, so a change lands only when each of their holds passes.
 */
export default goal({
  id: "agrestic",
  statement: "Agrestic is the TypeScript package @agrestic/engine, and its work lands on this repository's main branch.",
  workspace: "main",
  serves: ["phase.observe", "phase.gate", "phase.harness", "phase.learn", "phase.judge"],
  governedBy: [
    "ts.package",
    "goal.unit",
    "graph",
    "submit",
    "claims",
    "records",
    "inputs.attested",
    "series",
    "signals",
    "judges",
    "git.truth",
    "headless",
    "api.surface",
    "publishable",
    "deps.none",
  ],
});
