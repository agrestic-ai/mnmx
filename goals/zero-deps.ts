import { goal } from "./define.ts";

export default goal({
  id: "deps.none",
  statement:
    "The engine has no runtime dependencies: hashing, signing and git come from Node and the git binary, " +
    "so nothing outside them can change what the engine hashes, signs or lands.",
  hold: { max: 0 },
  serves: ["compliance.monitored"],
  measure: { from: "artifact:package", version: 1, unit: "deps", value: (pkg: { dependencies?: object }) => Object.keys(pkg.dependencies ?? {}).length },
});
