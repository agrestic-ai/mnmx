import { goal } from "./define.ts";

export default goal({
  id: "deps.none",
  statement: "The engine has no runtime dependencies: hashing, signing and git come from Node and the git binary.",
  hold: { max: 0 },
  serves: ["recoverable"],
  measure: { from: "artifact:package", version: 1, unit: "deps", value: (pkg: { dependencies?: object }) => Object.keys(pkg.dependencies ?? {}).length },
});
