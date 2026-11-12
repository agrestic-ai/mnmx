import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "series",
  statement: "Every record carries every quantity, so each goal accumulates a series per measure with no extra storage, keyed by measure version and, for judgments, by judge.",
  hold: { max: 0 }, // every acceptance entry is demonstrated by a passing test
  measure: demonstrated,
  acceptance: {
    views: "Views: trajectory (values on landed heads in time order, smoothed over a window), velocity (change per week, signed so improvement is positive) and gap (distance to a target). Rejected submits are excluded from trajectories.",
    noise: "Every quantity has a noise band: the spread of its value when re-measured on an unchanged state, or the band its measure declares.",
    "unknown-band": "The band is unknown until the measure declares one or a head has been re-measured, and while it is unknown nothing reacts: no ratchet proposal, however many lands clear the bound.",
    trends: "Trends are robust fits with a confidence interval; a slope whose interval includes zero is flat. Forecasts are ranges of dates or nothing; a single-date ETA is never shown. Equal forecast endpoints are a single-date ETA, even when represented as a pair; return no forecast when a nonzero-width range cannot be justified.",
    ratchet: "When the smoothed value has stayed stricter than a hold's bound by more than the band for the whole window, not a prefix of it, a proposal moves the bound toward the target, to the smoothed value minus the band. A proposal changes nothing until a person lands it. Ratchet proposals use only the mechanical measure that defines the hold; judgment-selected series never propose changes to mechanical holds.",
    "measure-only": "A measure's series reads only that measure's results: other measures on the same records and judgment records do not enter it. When a caller omits version or unit selection, the public view resolves the current complete measure identity, returns explicitly separated series, or refuses an ambiguous request; it never silently pools incompatible versions or units into one trajectory or analysis.",
    "judge-revisions": "A judge's identity includes its definition revision, so series, smoothing, noise, trends, forecasts and calibration never pool scores from two revisions of one judge.",
    "workspace-less": "A goal without a workspace reads its own records, judgments included, together with the records of the workspaces it governs, where its bound was measured.",
  },
  serves: ["data.over.time"],
});
