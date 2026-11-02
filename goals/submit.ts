import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "submit",
  statement: "submit is the only write and check previews it: a change lands only when every hold governing its targets passes on attested evidence about the exact state it would produce.",
  hold: { max: 3 }, // acceptance entries no passing test names yet
  target: 0,
  measure: demonstrated,
  acceptance: {
    "measures-candidate": "A submit resolves the holds governing its target and measures the candidate state (base + change) against each using only attested inputs.",
    queue: "Submits land through a merge queue: submits to the same goal are evaluated in order against the head they will actually land on.",
    carry: "A change made on an older base is carried onto the current head (in git, merge-tree) and that result is the candidate. Evidence is bound to the candidate, so evidence about a stale candidate makes the verdict unknown rather than rejecting the base outright, and a genuine merge conflict is a recorded rejection.",
    "one-write": "Land and record are one step, and a rejection is recorded too. The head, every target's record, the release of the completed claim and the inputs read are one store write.",
    "request-id": "Every submit carries a request id, and repeating it returns the recorded result, so a retried hook never lands twice. A retry returns the complete prior outcome for every target, without duplicate lands or records.",
    "multi-goal": "A change spanning several goals is one submit checked against the union of their holds. Each named target receives its own signed outcome record on its own chain, with the shared request id and candidate head, so read, certification, audit and self-scoring checks work from every target.",
    "atomic-targets": "Landing, all target records, and completion of named claims commit atomically: a conflict or write failure leaves all of them unchanged.",
    "side-calls": "Claims, checkpoints, observations and judgments are records written through the same signed, queued path; they are their own calls beside submit, not kinds of it.",
    expectation: "Landing is not success: a submit may carry an expected outcome and when it should be observable. A land records that, and it becomes the goal's next review, reported by read and counted by due, until an observe follows it; then the goal file's review stands. When no expectation is given none is invented.",
    "no-self-grading": "No self-grading: a change is measured with the goals, bounds and judges in force before it. The engine holds the goal set in force; after a change to goal files lands, the harness gives it the new set and that applies to later submits only.",
    "break-glass": "Break-glass: a named person, never an agent, may land a change that fails a hold by naming exactly the holds it bypasses, with a reason and an expiry (72 hours by default). The failing result stays failed, the override is recorded, and an achieve-goal with a named owner is created to restore compliance and returned for adoption into the goal files.",
    "repair-only": "Past expiry the goal accepts only repair submits. A repair is a submit that serves the repair goal, and it is checked under every hold like any other, including the bypassed ones; the override is resolved when a later land or observe shows the bypassed holds passing.",
    "no-second-bypass": "A repair clearing an expired override must pass every hold; attaching another break-glass override cannot re-bypass the failing holds.",
    "repairs-unblocked": "Repairs are never blocked by the problem they fix, because only holds gate, never targets or health findings.",
    "serves-in-force": "A submit's serves names goals in force, or the repair goal of an override on its target, which exists before the harness adopts it; anything else is refused before anything is written.",
    "check-preview": "For the same request and unchanged snapshot, check previews submit eligibility, including override expiry, repair-only freeze, and claim authority, without writing records or refs; a passing measure verdict alone is not a claim that landing is permitted.",
    "retry-concurrent": "When a concurrent writer moves a head or record tip after evaluation, submit retries internally from a fresh snapshot, carrying the change forward and re-evaluating all evidence and policies. Retries are bounded; exhaustion returns an explicit retryable conflict without partial mutation. A failed attempt's passing verdict must never be reused for a different candidate.",
  },
  serves: ["atomic", "compliance.monitored"],
});
