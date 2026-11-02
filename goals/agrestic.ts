import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

/** The project: a goal with a workspace. Everything below governs or serves it. */
export default goal({
  id: "agrestic",
  statement:
    "Agrestic is a goal & compliance engine, published as the TypeScript package @agrestic/engine. " +
    "The fundamental unit is the goal; principles, constraints, objectives, policy packages and projects are all goals " +
    "that fill in different fields. The engine keeps goals, evidence and history, and decides what may land. " +
    "It needs nothing else except a record of what happened and one way to change things.",
  owner: "op:kyle",
  workspace: "main",
  serves: ["code.story"],
  governedBy: ["api.surface", "publishable", "deps.none", "build.typecheck", "build.tests"],
  ...review,
});
