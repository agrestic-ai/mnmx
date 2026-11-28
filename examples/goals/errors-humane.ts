import { goal } from "../../src/index.ts";
import { errorsHumane } from "@mnmx/engine/stdlib";
import reviewer from "../judges/reviewer.ts";

export default goal({
  ...errorsHumane(reviewer, "./judges/errors-humane.md"),
  owner: "team:support",
  nextReview: { on: "release" },
});
