import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "series",
  statement:
    "Every record carries every quantity, so each goal accumulates a series per measure with no extra storage, keyed by measure version " +
    "and, for judgments, by judge. Views: trajectory (values on landed heads, smoothed over a window), velocity (change per week, signed so " +
    "improvement is positive) and gap (distance to a target). Rejected submits are excluded from trajectories. Every quantity has a noise band: " +
    "the spread of its value when re-measured on an unchanged state. Trends are robust fits with a confidence interval; a slope whose interval " +
    "includes zero is flat. Forecasts are ranges of dates or nothing; a single-date ETA is never shown. Nothing reacts inside the band. " +
    "The ratchet proposes and a person accepts: when the smoothed value has stayed stricter than a hold's bound by more than the band for the " +
    "whole window, a proposal moves the bound toward the target, to the smoothed value minus the band. Bounds move only through accepted submits. " +
    "Signals exposed along serves edges: stalled (a gap still open with velocity flat or negative), drift (an aspire-goal's judge scores falling while " +
    "every hold that serves it passes on its latest land), friction (rejection rate, open overrides and their age, how often each hold blocks), " +
    "sizing (each claim's estimate beside the hours to its land, and whether it expired), calibration (each judge's agreement with operators and " +
    "operators' agreement with each other), and follow-up (an overdue review, and lands whose expected outcome was due and never observed). " +
    "A goal without a workspace includes its own records, especially judgments, and also reads applicable measure series from the workspaces " +
    "it governs, where its bound was measured. Its public series view must not discard its own judgment history merely because it has no workspace." +
    " The band is unknown until the measure declares one or a head has been re-measured, and while it is unknown nothing reacts: no ratchet proposal, however many lands clear the bound. A ratchet needs the whole window, not a prefix of it.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
