import { goal } from "./define.ts";

export default goal({
  id: "adoption.independent-maintainers",
  statement: "An independent maintainer can use MNMX to make and verify a meaningful change in an unfamiliar installation.",
  serves: ["goal.loops"],
  acceptance: {
    setup: "Two maintainers outside the development team use the published instructions in two repositories new to MNMX. Record the package revision, setup attempts and time to a first useful result.",
    turn: "Each maintainer chooses a real project constraint, runs one bounded turn and identifies the candidate change, evidence, verdict and actual integration state without coaching.",
    recovery: "After a controlled interruption in a disposable branch or copy, each maintainer recovers the pending decision and explains whether the work landed. Record assistance, errors, abandonment and time spent.",
    autonomy: "After the first turn, ask each maintainer to explain one choice between acting and waiting, what the worker could spend, and what would change the next decision. Record voluntary reuse and reasons to stop separately from the initial study.",
    decision: "After four weeks, compare both accounts, including unsuccessful attempts. Name the first instruction, default or recovery behavior to retain or revise. Keep external CI pilot evidence separate.",
  },
  nextReview: { on: "four weeks after opening the independent maintainer trial" },
});
