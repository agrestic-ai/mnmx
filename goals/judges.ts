import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "judges",
  statement:
    "A judge is defined independently with a stable id, pinned model and evaluation prompt; multiple goals may reference the same judge. " +
    "Each judged goal owns its criteria (a rubric prompt and scoring scale). The judge evaluates a project at an exact head against " +
    "the selected goal's statement and criteria, and records a score with evidence and remaining gaps in its rationale. Its identity is " +
    "the judge's id and definition commit, supplied by the harness. Scores and calibration remain scoped to the goal and subject, even " +
    "when a judge is shared. Each judgment retains the evaluated goal statement and criteria snapshot or an immutable revision reference " +
    "that identifies them. Historical scores must not be silently relabeled using today's criteria. This provenance is separate from the " +
    "judge definition revision. A harness or trusted runner executes the judge, never the actor being " +
    "scored: whoever landed the judged head (its land record lives on the chain of a goal that serves the aspire-goal, transitively) may not record " +
    "a judgment of it, as judge runner or as operator; the engine stores and checks its output as judgment records. Operators record their own judgments as ordinary records, never edits " +
    "to the judge's score. Agreement between judge and operators, and among operators, is the judge's feedback: low agreement among operators " +
    "means the goal's statement is unclear. Judgments never gate and never ratchet.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
