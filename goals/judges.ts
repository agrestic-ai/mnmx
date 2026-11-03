import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "judges",
  statement: "A judge is defined once, apart from the goals that use it, and each judged goal owns the criteria it is judged against; judgments guide and never gate.",
  hold: { max: 0 }, // every acceptance entry is demonstrated by a passing test
  measure: demonstrated,
  acceptance: {
    definition: "A judge has a stable id, a pinned model and an evaluation prompt, and multiple goals may reference the same judge. Each judged goal owns its criteria: a rubric prompt and a scoring scale.",
    evaluation: "A judgment names the exact head it judged, a score on the goal's own scale (any other score is refused) and the rationale behind it.",
    identity: "A judge's identity is its id and definition revision, supplied by the harness; a judgment naming another judge, or no revision, is refused.",
    scoped: "Scores and calibration stay scoped to the goal and subject, even when a judge is shared.",
    snapshot: "Each judgment keeps the goal's statement, acceptance entries and criteria as they stood when it was made, so a later edit to the goal never relabels an old score.",
    runner: "A harness or trusted runner executes the judge and the engine records its score as a judgment record; an agent's judgment must name the judge identity it ran.",
    "no-self-scoring": "Whoever landed the judged head (its land record lives on the chain of a goal that serves the aspire-goal, transitively) may not record a judgment of it, as judge runner or as operator.",
    operators: "Operators record their own judgments as ordinary records under their own identity, which may name the judge record they corroborate or dispute, and never edit the judge's score.",
    agreement: "Agreement is computed per judge from scores on the same goal and subject: the share of operator scores within tolerance of the judge's, and the share of operator pairs within tolerance of each other.",
  },
  serves: ["compliance.monitored", "goal.loops"],
});
