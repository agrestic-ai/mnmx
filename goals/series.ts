import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "series",
  statement: "Every record carries every quantity, so each goal accumulates a series per measure with no extra storage, keyed by measure version and, for judgments, by judge.",
  hold: { max: 3 }, // acceptance entries no passing test names yet
  target: 0,
  measure: demonstrated,
  acceptance: {
    views: "Views: trajectory (values on landed heads, smoothed over a window), velocity (change per week, signed so improvement is positive) and gap (distance to a target). Rejected submits are excluded from trajectories.",
    noise: "Every quantity has a noise band: the spread of its value when re-measured on an unchanged state. Nothing reacts inside the band.",
    "unknown-band": "The band is unknown until the measure declares one or a head has been re-measured, and while it is unknown nothing reacts: no ratchet proposal, however many lands clear the bound.",
    trends: "Trends are robust fits with a confidence interval; a slope whose interval includes zero is flat. Forecasts are ranges of dates or nothing; a single-date ETA is never shown.",
    ratchet: "The ratchet proposes and a person accepts: when the smoothed value has stayed stricter than a hold's bound by more than the band for the whole window, a proposal moves the bound toward the target, to the smoothed value minus the band. A ratchet needs the whole window, not a prefix of it. Bounds move only through accepted submits.",
    signals: "Signals are exposed along serves edges: stalled (a gap still open with velocity flat or negative), drift (an aspire-goal's judge scores falling while every hold that serves it passes on its latest land), friction (rejection rate, open overrides and their age, how often each hold blocks), sizing (each claim's estimate beside the hours to its land, and whether it expired), calibration (each judge's agreement with operators and operators' agreement with each other), and follow-up (an overdue review, and lands whose expected outcome was due and never observed).",
    "measure-only": "A measure's series reads only that measure's results: other measures on the same records and judgment records do not enter it.",
    "judge-revisions": "A judge's identity includes its definition revision, so series, smoothing, noise, trends, forecasts and calibration never pool scores from two revisions of one judge.",
    "workspace-less": "A goal without a workspace includes its own records, especially judgments, and also reads applicable measure series from the workspaces it governs, where its bound was measured. Its public series view must not discard its own judgment history merely because it has no workspace.",
  },
  serves: ["data.over.time", "goal.loops"],
});
