import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "inputs.attested",
  statement:
    "Measures are only as honest as what they read, so every input is attested by something other than the submitting actor: " +
    "a trusted runner for artifacts (test results, coverage, licenses), a named person for approvals. Inputs are content-addressed " +
    "and bound to the exact candidate state they describe, so any verdict can be re-run later and must give the same answer, " +
    "and an agent cannot hand in its own coverage file. A missing, mismatched or unverifiable input makes its measure unknown.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
