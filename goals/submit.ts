import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "submit",
  statement:
    "submit is the only write; check previews it. A submit resolves the holds governing its target, measures the candidate state " +
    "(base + change) against each using only attested inputs, and lands through a merge queue: submits to the same goal are evaluated " +
    "in order against the head they will actually land on. A change made on an older base is carried onto the current head (in git, merge-tree) " +
    "and that result is the candidate; evidence is bound to the candidate, so evidence about a stale candidate makes the verdict unknown rather than " +
    "rejecting the base outright, and a genuine merge conflict is a recorded rejection. Land and record are one step; a rejection is recorded too. " +
    "Every submit carries a request id and repeating it returns the recorded result, so a retried hook never lands twice. " +
    "A change spanning several goals is one submit checked against the union of their holds. Claims, checkpoints, observations and judgments are " +
    "records written through the same signed, queued path; they are their own calls beside submit, not kinds of it. Landing is not success: " +
    "a submit may carry an expected outcome and when it should be observable; a land records that and it becomes the goal's next review, " +
    "which read reports. When no expectation is given none is invented. No self-grading: a change is measured with the goals, " +
    "bounds and judges in force before it. Break-glass: a named person, never an agent, may land a change that fails a hold by naming " +
    "exactly the holds it bypasses, with a reason and an expiry (72 hours by default); the failing result stays failed, the override is " +
    "recorded, and an achieve-goal with a named owner is created to restore compliance and returned for adoption into the goal files. " +
    "Past expiry the goal accepts only repair submits: a repair is a submit that serves the repair goal, and it is checked under every hold like any " +
    "other, including the bypassed ones; the override is resolved when a later land or observe shows the bypassed holds passing. " +
    "Repairs are never blocked by the problem they fix because only holds gate, never targets or health findings. " +
    "The engine holds the goal set in force; after a change to goal files lands, the harness gives it the new set and that applies to later submits only.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
