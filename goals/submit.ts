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
    "A change spanning several goals is one submit checked against the union of their holds. Each named target receives its own signed outcome " +
    "record on its own chain, with the shared request id and candidate head, so read, certification, audit and self-scoring checks work from every " +
    "target. Landing, all target records, and completion of named claims commit atomically: a conflict or write failure leaves all of them " +
    "unchanged. A retry returns the complete prior outcome for every target, without duplicate lands or records. Claims, checkpoints, observations and judgments are " +
    "records written through the same signed, queued path; they are their own calls beside submit, not kinds of it. Landing is not success: " +
    "a submit may carry an expected outcome and when it should be observable; a land records that and it becomes the goal's next review, " +
    "which read reports. When no expectation is given none is invented. No self-grading: a change is measured with the goals, " +
    "bounds and judges in force before it. Break-glass: a named person, never an agent, may land a change that fails a hold by naming " +
    "exactly the holds it bypasses, with a reason and an expiry (72 hours by default); the failing result stays failed, the override is " +
    "recorded, and an achieve-goal with a named owner is created to restore compliance and returned for adoption into the goal files. " +
    "Past expiry the goal accepts only repair submits: a repair is a submit that serves the repair goal, and it is checked under every hold like any " +
    "other, including the bypassed ones; the override is resolved when a later land or observe shows the bypassed holds passing. " +
    "Repairs are never blocked by the problem they fix because only holds gate, never targets or health findings. " +
    "A repair clearing an expired override must pass every hold; attaching another break-glass override cannot re-bypass the failing holds. " +
    "For the same request and unchanged snapshot, check previews submit eligibility, including override expiry, repair-only freeze, and " +
    "claim authority, without writing records or refs; a passing measure verdict alone is not a claim that landing is permitted. " +
    "When a concurrent writer moves a head or record tip after evaluation, submit retries internally from a fresh snapshot, carrying the " +
    "change forward and re-evaluating all evidence and policies. Retries are bounded; exhaustion returns an explicit retryable conflict " +
    "without partial mutation. A failed attempt's passing verdict must never be reused for a different candidate. " +
    "The engine holds the goal set in force; after a change to goal files lands, the harness gives it the new set and that applies to later submits only." +
    " A submit's serves names goals in force, or the repair goal of an override on its target, which exists before the harness adopts it; anything else is refused before anything is written. A land's expectation is the goal's next review, reported by read and counted by due, until an observe follows it; then the goal file's review stands. The head, every target's record, the release of the completed claim and the inputs read are one store write.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
