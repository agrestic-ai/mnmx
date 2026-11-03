import { goal } from "./define.ts";

/**
 * A policy package: an ordinary goal that governs others. What any TypeScript
 * package here must hold reaches the project through it, the way a base style
 * reaches a service.
 */
export default goal({
  id: "ts.package",
  statement: "A TypeScript package typechecks under strict mode and has a test suite that passes and says which acceptance entry each test demonstrates.",
  governedBy: ["build.typecheck", "build.tests"],
});
