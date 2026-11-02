// A goal owns its criteria and references an independently defined judge.
import { goal } from "../../src/index.ts";

import reviewer from "../judges/reviewer.ts";

export default goal({
  id: "errors.humane",
  statement: "Errors help the user recover and never expose internals.",
  owner: "team:support",
  judge: reviewer,
  criteria: {
    prompt: "./judges/errors-humane.md",
    scale: { 1: "Leaks internals", 3: "Accurate but unhelpful", 5: "Says what to do next" },
  },
  nextReview: { on: "release" },
});
