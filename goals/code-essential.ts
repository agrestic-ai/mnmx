import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

export default goal({
  id: "code.essential",
  statement:
    "Prefer straightforward, readable solutions over cleverness, terseness or speculative generality. Each abstraction and unusual technique earns its place by making required behavior easier to understand and maintain or by delivering a concrete, evidenced benefit.",
  acceptance: {
    simplicity: "Readers can follow important decisions without decoding unnecessary indirection, compressed expressions or hidden side effects. Deliberate repetition is acceptable when it makes the behavior clearer; duplicated policy is a concern when it can diverge materially.",
    justification: "Complexity has an identifiable purpose and proportionate benefit. Fewer lines, more reuse, fashionable patterns and apparent sophistication are not evidence of a better design on their own. Necessary complexity need not be removed merely to make the implementation look simpler.",
  },
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-essential.md",
    scale: { 1: "Cleverness or unnecessary machinery obscures required behavior", 2: "Several abstractions, shortcuts or conflicting policies impede understanding", 3: "The design is mostly straightforward but material unjustified complexity remains", 4: "Readable solutions dominate and necessary complexity has clear purposes, with limited concerns", 5: "The design makes required behavior clear with no identified material complexity lacking justification" },
  },
});
