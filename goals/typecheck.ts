import { goal } from "./define.ts";

export default goal({
  id: "build.typecheck",
  statement: "Strict TypeScript typechecks cleanly and builds to dist with declarations.",
  hold: { max: 0 },
  serves: ["recoverable"],
  measure: { from: "artifact:typecheck", version: 1, unit: "errors", value: (t: { errors: number }) => t.errors },
});
