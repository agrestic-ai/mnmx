import { demonstratedGoal } from "./define.ts";

export default demonstratedGoal({
  id: "signals",
  statement: "Records are the feedback: every goal exposes signals computed from them, and they roll up its serves edges to the goals it exists for.",
  acceptance: {
    observations: "Keep dated external evidence by stable project, goal, measure, version, unit and cohort. A repeated sample counts once. Keep an unknown result distinct from an unchanged one and distinguish levels from changes.",
    progress: "Compare distinct attempts with observed outcome changes over seven and thirty days. Surface excluded opportunities, missing measurements and weak results separately, including work serving a broader goal. A review signal never blocks a submission.",
    stalled: "Stalled: a goal's gap to its target is still open while its velocity is flat or negative.",
    drift: "Drift: an aspire-goal's judge scores are falling while every hold that serves it passes on its latest land, override or observe. A serving goal with no hold imposes no passing-record prerequisite: adding a statement-only serving goal, even one with no records, does not suppress otherwise valid drift.",
    friction: "Friction: lands and rejections, the rejection rate, how often each hold blocked work, and open overrides with the age of the oldest.",
    sizing: "Sizing: each claim's estimate beside the hours to its land, and whether it expired unfinished.",
    calibration: "Calibration: each judge's agreement with operators, and operators' agreement with each other, on the goal's records.",
    "follow-up": "Follow-up: an overdue review, and lands whose expected outcome came due with no observe after it.",
    rollup: "A goal reports which goals serving it, directly or transitively, are stalled, drifting, overdue, failing on their latest land, override or observe, or carrying an open override, so a goal with no measure of its own still sees the state of the work done for it.",
  },
  serves: ["goal.loops", "data.over.time"],
});
