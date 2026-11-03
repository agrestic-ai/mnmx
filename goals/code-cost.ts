import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

export default goal({
  id: "code.cost",
  statement:
    "Speed comes from the right structure: the work an operation does grows with what changed, not with history, " +
    "and no cache, index or fast path exists that a better structure would make unnecessary or that makes the code harder to read.",
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-cost.md",
    scale: { 1: "Common operations rescan history, or speed is bought with unreadable code", 2: "Several operations grow with history; some caches patch over structure", 3: "One hot path grows with history, or one cache hides a structural problem", 4: "Costs follow the structure; one shortcut is harder to read than it need be", 5: "Every operation's cost follows from the structure, and nothing is clever" },
  },
});
