import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "judges",
  statement: "A judge is defined once, apart from the goals that use it, and each judged goal owns the criteria it is judged against; judgments guide and never gate.",
  hold: { max: 1 }, // acceptance entries no passing test names yet
  target: 0,
  measure: demonstrated,
  acceptance: {
    definition: "A judge has a stable id, a pinned model and an evaluation prompt, and multiple goals may reference the same judge. Each judged goal owns its criteria: a rubric prompt and a scoring scale.",
    evaluation: "The judge evaluates a project at an exact head against the selected goal's statement, acceptance entries and criteria, and records a score with evidence and remaining gaps in its rationale.",
    identity: "Its identity is the judge's id and definition commit, supplied by the harness.",
    scoped: "Scores and calibration remain scoped to the goal and subject, even when a judge is shared.",
    snapshot: "Each judgment retains the evaluated goal statement and criteria snapshot, or an immutable revision reference that identifies them. Historical scores must not be silently relabeled using today's criteria. This provenance is separate from the judge definition revision.",
    runner: "A harness or trusted runner executes the judge, never the actor being scored; the engine stores and checks its output as judgment records.",
    "no-self-scoring": "Whoever landed the judged head (its land record lives on the chain of a goal that serves the aspire-goal, transitively) may not record a judgment of it, as judge runner or as operator.",
    operators: "Operators record their own judgments as ordinary records, never edits to the judge's score.",
    agreement: "Agreement between judge and operators, and among operators, is the judge's feedback: low agreement among operators means the goal's statement is unclear.",
    "never-gate": "Judgments never gate and never ratchet.",
  },
  serves: ["compliance.monitored", "goal.loops"],
});
