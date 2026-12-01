import { GoalError, refSafe } from "./goal.ts";

/** Project vocabulary, also used verbatim in criterion history and review requests. */
interface ReviewCase {
  id: string;
  anchor: string;
}

interface Outcome extends ReviewCase {
  person: string;
  entry: string;
  surface: string;
  observation: string;
}

function review<T extends ReviewCase>(spec: T, fields: readonly (keyof T)[], rubric: string) {
  refSafe("review goal id", spec.id);
  for (const key of ["id", "anchor", ...fields] as const) {
    const value = spec[key];
    if (typeof value !== "string" || !value.trim()) throw new GoalError(`Expected nonempty text for ${String(key)}`);
  }
  return [
    `Within the current review budget, repeat this regression case: ${spec.anchor}.`,
    "Choose one different, neglected case yourself from the eligible scenarios. Use prior criterion observations and remaining questions to explain your choice. Record both choices and the reason before inspecting their outcomes.",
    "Describe what you observe first, then compare it with each commitment. For each case cite the delivered evidence and location or time. Record missing evidence as unknown.",
    rubric,
  ].join(" ");
}

export function visualLegibilityInUse(spec: Outcome & { viewing: string; compositing: string; exceptions?: string }) {
  return {
    id: spec.id,
    statement: `${spec.person} can perceive the promised subject or action through ${spec.entry} on ${spec.surface}.`,
    acceptance: {
      recognition: `At ${spec.viewing}, a viewer can describe this from the image or sequence: ${spec.observation}.`,
      compositing: `At ${spec.viewing}, inspect the final crop: ${spec.compositing}. Intentional treatments: ${spec.exceptions ?? "none declared"}.`,
    },
    critique: review(spec, ["person", "entry", "surface", "observation", "viewing", "compositing"], "Where can a fresh viewer identify the subject, contact and motion without caption cues? Use an ordered sequence for action. Inspect ground continuity, occlusion and label overlap independently of recognition. Enlarge only to locate an artifact seen in context. State which parts of the motion the capture actually shows."),
  };
}

export function ordinaryEndToEndOutcome(spec: Outcome & { initial: string; budget: string }) {
  return {
    id: spec.id,
    statement: `${spec.person} can use ${spec.entry} to reach the promised outcome on ${spec.surface}.`,
    acceptance: {
      entry: `Begin from ${spec.initial} through ${spec.entry} within ${spec.budget}.`,
      delivery: `Follow that same attempt to ${spec.surface} and observe: ${spec.observation}.`,
    },
    critique: review(spec, ["person", "entry", "surface", "observation", "initial", "budget"], "Trace the public invocation, intermediate handoffs and final consumer on the same candidate. Scope a seeded intermediate state to downstream behavior. For a causal claim, vary one input from a matched start and compare delivered outcomes."),
  };
}

export function representativeCoverage(spec: ReviewCase & { population: string; reference: string; slices: string; unknowns: string }) {
  return {
    id: spec.id, statement: `Account for coverage of ${spec.population}.`,
    acceptance: {
      population: `Derive eligible members independently from ${spec.reference}. Preserve uncertainty about ${spec.unknowns}.`,
      distribution: `Report eligible, observed and missing members by ${spec.slices}. Compare consequential frequencies with the reference or a justified expected range.`,
    },
    critique: review(spec, ["population", "reference", "slices", "unknowns"], "Which eligible members never appear? Inspect a plausible omission or outlier. Cite the independent denominator, slice counts and limits of the comparison."),
  };
}

export function boundedUnattendedProgress(spec: ReviewCase & { schedule: string; unit: string; limits: string; terminal: string; failureScope: string }) {
  return {
    id: spec.id, statement: `${spec.schedule} completes ${spec.unit} within ${spec.limits}.`,
    acceptance: {
      initiation: `Trace one real eligible wake of ${spec.schedule} to its work unit and run ID.`,
      continuation: `Across allowed waits, interruptions and duplicate wakes, continue the same run within ${spec.limits}.`,
      terminal: `The initiating schedule retains ownership through independent verification of ${spec.terminal} on that run.`,
      isolation: `Limit failures to ${spec.failureScope} and observe the next eligible independent unit within policy.`,
    },
    critique: review(spec, ["schedule", "unit", "limits", "terminal", "failureScope"], "Trace the initiating job, wake, run identity, ownership and independent terminal receipt. Distinguish assisted completion, valid deferral, terminal failure and verified unattended success. A disposable clock or ledger supports only the local recovery behavior exercised."),
  };
}
