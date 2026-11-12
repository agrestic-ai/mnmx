import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "submit",
  statement: "submit is the only write and check previews it: a change lands only when its targets' explicit prerequisites are finished and every governing hold passes on attested evidence about the exact state it would produce, unless that hold is explicitly overridden.",
  hold: { max: 0 }, // every acceptance entry is demonstrated by a passing test
  measure: demonstrated,
  acceptance: {
    "protected-context": "Explicit context obligations propagate to all context descendants as protected floors. They may tighten but cannot weaken, conflict or be bypassed by break-glass. Ordinary obligations retain their existing override behavior.",
    "measures-candidate": "A submit resolves the holds governing its target and measures the candidate state (base + change) against each using only attested inputs.",
    queue: "Submits to the same goal are evaluated one at a time, in order, each against the head it will actually land on.",
    carry: "A change made on an older base is carried onto the current head (in git, merge-tree) and that result is the candidate. Evidence about a stale candidate makes the verdict unknown rather than rejecting the base outright, and a genuine merge conflict is a recorded rejection.",
    "one-write": "The new head, every target's record, the release of a completed claim and the inputs read are one store write: a conflict or write failure leaves all of them unchanged.",
    rejected: "A submit that does not land is recorded as a reject, with the results and blocks that stopped it.",
    dependencies: "check exposes dependency readiness per target and fails with blocks naming unfinished prerequisites and their states. submit records those blocks as a normal rejection without moving workspace heads or releasing claims. Every target must satisfy its dependencies; submitting a prerequisite alongside its dependent does not finish it, and break-glass cannot bypass dependencies. Previously acquired claims do not exempt later submissions. After completion and reload, a new request id can proceed, while retrying a rejected request returns its original rejection.",
    "request-id": "Every submit carries a request id, and repeating it returns the complete prior outcome for every target, rejections included, without a second land or record.",
    "multi-goal": "A change spanning several goals is one submit checked against the union of their holds. Each named target receives its own signed outcome record on its own chain, with the shared request id and candidate head.",
    "side-calls": "Claims, checkpoints, observations and judgments are records written through the same signed path; they are their own calls beside submit, not kinds of it.",
    expectation: "A submit may carry an expected outcome and when it should be observable. A land records it, and it becomes the goal's next review until an observe follows; then the goal file's review stands. When no expectation is given none is invented.",
    "no-self-grading": "A change is measured with the goals, measures, bounds and judges in force before it; a change to goal files applies to later calls only, once the harness reloads the engine with it. Claims, checks and submissions use dependency states from the definitions captured when called, including through queue waits, I/O and retries.",
    "break-glass": "A named person, never an agent, may land a change that fails a hold by naming exactly the holds it bypasses, with a reason and an expiry (72 hours by default). The failing result stays failed, the override is recorded, and an achieve-goal with a named owner is returned for adoption to restore compliance.",
    "repair-only": "Past an override's expiry the goal accepts only repair submits: submits that serve the repair goal, checked under every hold including the bypassed ones. The override is resolved when a later land or observe shows the bypassed holds passing.",
    "no-second-bypass": "A repair clearing an expired override cannot attach another override to bypass the failing holds again.",
    "repairs-unblocked": "Targets and health signals never gate, so a repair may land while the shortfall it addresses is still visible, provided its prerequisites and other submission gates permit it.",
    "serves-in-force": "A submit's serves names goals in force, or the repair goal of an override on its target, which exists before the harness adopts it; anything else is refused before anything is written.",
    "check-preview": "check reports what submit would do for the same request and snapshot, including dependencies, override expiry, the repair-only freeze and claim authority, and writes no record or ref. Like submit, it refuses unsatisfied eligibility gates before preparing a candidate or evaluating holds, returning candidate null and empty results and rejectedInputs; an unavailable candidate base cannot hide the eligibility blocks. Accountability remains validated on this early refusal.",
    "retry-concurrent": "When another writer moves the head or a record tip after evaluation, submit starts again from a fresh snapshot and re-measures everything, a bounded number of times, then returns a retryable conflict having changed nothing. A verdict is never reused for a different candidate.",
  },
  serves: ["atomic", "compliance.monitored"],
});
