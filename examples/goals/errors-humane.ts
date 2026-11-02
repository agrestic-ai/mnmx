// An aspire-goal: no numeric measure, so it carries its own judge.
import { agent, goal } from "../../src/index.ts";

export default goal({
  id: "errors.humane",
  statement: "Errors help the user recover and never expose internals.",
  owner: "team:support",
  judge: agent({
    model: "<pinned model id>",
    prompt: "./judges/errors-humane.md",
    scale: { 1: "Leaks internals", 3: "Accurate but unhelpful", 5: "Says what to do next" },
  }),
  nextReview: { on: "release" },
});
