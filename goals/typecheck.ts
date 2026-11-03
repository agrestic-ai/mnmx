import { goal } from "./define.ts";

/** The runner typechecks with --strict itself, so the package's own config cannot relax it. */
export default goal({
  id: "build.typecheck",
  statement: "The code typechecks with no errors under TypeScript's strict mode.",
  hold: { max: 0 },
  serves: ["code.essential"],
  measure: { from: "artifact:typecheck", version: 2, unit: "errors", value: (t: { errors: number }) => t.errors },
});
