import { goal } from "./define.ts";

/**
 * A policy package: an ordinary goal that governs others. What any TypeScript
 * package here must hold reaches the project through it, the way a base style
 * reaches a service.
 */
export default goal({
  id: "ts.package",
  statement: "A TypeScript package typechecks under strict mode and has a passing test suite with traceable collective coverage of its acceptance requirements.",
  governedBy: ["build.typecheck", "build.tests"],
});
