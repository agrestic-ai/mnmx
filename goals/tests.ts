import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "build.tests",
  statement:
    "npm test runs a suite that exercises the engine end to end, including the git store against a real repository, and it passes. " +
    "Tests demonstrate the required behavior, including refusals and unchanged state after failure, rather than only counting successful calls. " +
    "Conformance cases include judgment-backed holds being refused; designated-person approval rejecting other signers; agents accountable only " +
    "to verified people; expired or replaced claims unable to authorize landing; invalid same-chain batches and competing writes preserving " +
    "chain integrity in both stores; and multi-goal submits recording every target atomically, including rollback and idempotent retry. " +
    "Also exercise numeric wrappers over known judgment sources, cycles in each edge kind, check/submit agreement under expired overrides, " +
    "repair attempts carrying a second bypass, internal retry after concurrent head movement, and a workspace-less goal's own judgment series. " +
    "Probe measure-specific series with unrelated judgment records present, separate judge/operator and operator/operator calibration with " +
    "other goals and heads present, and historical judgments after changing a goal's criteria. " +
    "A focused judge-revision conformance case records the same judge id at two definition commits: selecting either identity must exclude " +
    "the other's scores. Adding records for another revision must not change the selected revision's points, smoothing, noise, trend or " +
    "forecast; broad history may expose separate series but must not silently pool revisions into one analysis. Exercise this through the " +
    "public goal-series API, including a goal without a workspace, and verify calibration keeps judge revisions separate as well. " +
    "A goal combining a legitimate mechanical hold with a judge must still produce no ratchet from its judgment-selected series; " +
    "exercise the signed judgment-to-public-series path, including analysis options that request a bound and target. " +
    "These are behavioral requirements regardless of the implementation's API names or module layout." +
    " Also exercise: a store write that fails leaving no land and no record; a chain altered or truncated in the store refused on read; an agent accountable to a person absent from the trust ring refused before any mutation; a land or checkpoint under a claim held by another actor, expired, or absent, refused with the claim intact; a rejection replayed by request id returning its reasons, including conflict and freeze; a land's expectation reported as next review and due until observed; serves cycles refused; invalid ref names refused with nothing written; and no ratchet proposal while the noise band is unknown.",
  owner: "op:kyle",
  hold: { min: 20 },
  target: 40,
  measure: {
    from: "artifact:tests",
    version: 1,
    unit: "passing tests",
    value: (t: { ok: boolean; passed: number; failed: number }) => (t.ok && t.failed === 0 ? t.passed : 0),
  },
  ...review,
});
