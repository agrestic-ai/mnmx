import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

export default goal({
  id: "code.narrative",
  statement:
    "A reader can explain the problem, the behavior users rely on and the reason for important decisions before needing to understand implementation details. Names, code and suitable documentation make the main workflows understandable without guesswork.",
  acceptance: {
    behavior: "Representative workflows identify who needs the behavior, the triggering situation, the observable outcome and material limitations. Assumptions and unresolved requirements are distinguished from established contracts; implementation details do not substitute for a clear problem statement.",
    explanation: "A maintainer can trace those workflows to their responsibilities and explain consequential choices and tradeoffs. Explanations serve the reader; no particular file, reading order, comment count or documentation template is required.",
  },
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-narrative.md",
    scale: { 1: "The problem and promised behavior are unclear", 2: "Common workflows require substantial guesswork about intent or outcomes", 3: "Main behavior is understandable but material assumptions or decisions remain unexplained", 4: "Behavior, intent and important decisions are clear with limited explanatory gaps", 5: "A reader can readily explain the behavior users rely on and why the design supports it" },
  },
});
