import { goal } from "@agrestic/engine";
import codeReviewer from "./judges/code-reviewer.ts";
import { review } from "./review.ts";

export default goal({
  id: "code.focus",
  statement:
    "Each module has one job and says so in its header; the largest module is still readable as one idea, and presentation, " +
    "graph traversal, queueing and storage do not live inside the engine that coordinates them.",
  owner: "op:kyle",
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-focus.md",
    scale: { 1: "Concerns mixed throughout", 2: "Some focused modules, one or two catch-alls", 3: "Mostly focused; the engine does too much", 4: "Focused; one misplaced function or two", 5: "Every function is in the only file it could be in" },
  },
  ...review,
});
