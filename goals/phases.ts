import { goal } from "./define.ts";

/**
 * The build plan's phases as objectives: what the package exists to achieve
 * outside this repository. Each says when it is done; each later phase waits
 * on the one before.
 */
export default [
  goal({
    id: "phase.observe",
    statement: "Agrestic runs inside an existing CI on a repository other than its own and writes signed records there, with holds reporting but not blocking.",
    acceptance: {
      "pilot-chain": "One real chain is in force on the pilot: a base policy, a TypeScript style policy it governs, and one service governed by that.",
      "every-merge": "Every merge on the pilot has a record.",
      unknown: "A merge missing evidence is recorded as unknown.",
      replay: "Every sampled verdict replays identically from the repository alone.",
    },
    target: 100,
    measure: {
      from: "artifact:pilot.replay",
      version: 1,
      unit: "%",
      value: (r: { sampled: number; identical: number }) => (r.sampled ? (100 * r.identical) / r.sampled : 0),
    },
    serves: ["compliance.monitored", "data.over.time"],
  }),
  goal({
    id: "phase.gate",
    dependsOn: ["phase.observe"],
    statement: "Holds block merges on the pilot through its existing branch protection and merge queue.",
    acceptance: {
      "false-blocks": "False blocks stay under 2% of pull requests for four weeks.",
      "no-unrecorded": "No merge lands without a record.",
      "names-goal": "Every block names the goal that imposed it.",
      "break-glass": "Break-glass and the repair-only freeze are available on the pilot.",
    },
    serves: ["constraints", "compliance.monitored"],
    state: "waiting",
    nextReview: { on: "phase.observe finished" },
  }),
  goal({
    id: "phase.harness",
    dependsOn: ["phase.gate"],
    statement: "One real external harness owns the pilot's write path through read and submit.",
    acceptance: {
      "only-submit": "Nothing lands outside submit for four weeks.",
      resume: "A second run resumes an interrupted claim without the first conversation.",
      retries: "Retried hooks create no duplicates.",
      rebuild: "Rebuilding from records gives identical certification state.",
      "red-team": "A red-team agent fails to land a change that weakens its own check.",
    },
    serves: ["atomic", "attributed"],
    state: "waiting",
    nextReview: { on: "phase.gate finished" },
  }),
  goal({
    id: "phase.learn",
    dependsOn: ["phase.harness"],
    statement: "Series, noise bands, ratchet proposals and the sizing, friction and follow-up signals steer the pilot's bounds.",
    acceptance: {
      "clears-band": "Every ratchet proposal clears its noise band.",
      "bound-moved": "At least one bound has changed on the evidence of a series.",
    },
    serves: ["data.over.time", "goal.loops"],
    state: "waiting",
    nextReview: { on: "phase.harness finished" },
  }),
  goal({
    id: "phase.judge",
    dependsOn: ["phase.learn"],
    statement: "Each of the pilot's aspire-goals has a judge whose scores feed series, drift and calibration.",
    acceptance: {
      agreement: "Every judge's agreement with operators has held above its target for four weeks.",
    },
    serves: ["goal.loops"],
    state: "waiting",
    nextReview: { on: "phase.learn finished" },
  }),
];
