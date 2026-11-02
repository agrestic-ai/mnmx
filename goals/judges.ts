import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "judges",
  statement:
    "An aspire-goal has no numeric measure, so it carries its own judge: an agent (pinned model, prompt file, scale) defined in the goal file " +
    "and versioned with it; its identity is the goal's id and commit, which the harness supplies when it records a judgment since the engine does not " +
    "know which commit its goals came from. A harness or trusted runner executes the judge, never the actor being " +
    "scored: whoever landed the judged head (its land record lives on the chain of a goal that serves the aspire-goal, transitively) may not record " +
    "a judgment of it, as judge runner or as operator; the engine stores and checks its output as judgment records. Operators record their own judgments as ordinary records, never edits " +
    "to the judge's score. Agreement between judge and operators, and among operators, is the judge's feedback: low agreement among operators " +
    "means the goal's statement is unclear. Judgments never gate and never ratchet.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
