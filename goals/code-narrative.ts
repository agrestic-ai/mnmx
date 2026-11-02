import { goal } from "@agrestic/engine";
import codeReviewer from "./judges/code-reviewer.ts";
import { review } from "./review.ts";

export default goal({
  id: "code.narrative",
  statement:
    "Reading the entry point and then each module in the order it presents them explains why every piece exists, all the way to the last module. " +
    "Each module is prepared for by the ones before it and introduces nothing the reader has not met.",
  owner: "op:kyle",
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-narrative.md",
    scale: { 1: "No order is stated or discernible", 2: "An order is stated but reading in it does not explain the design", 3: "The order explains the first half, then breaks", 4: "The order holds to the end with one or two unintroduced pieces", 5: "Every module is introduced before it is needed, to the end" },
  },
  ...review,
});
