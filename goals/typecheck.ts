import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "build.typecheck",
  statement: "Strict TypeScript typechecks cleanly and builds to dist with declarations.",
  owner: "op:kyle",
  hold: { max: 0 },
  measure: { from: "artifact:typecheck", version: 1, unit: "errors", value: (t: { errors: number }) => t.errors },
  ...review,
});
