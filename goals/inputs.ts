import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "inputs.attested",
  statement:
    "Measures are only as honest as what they read, so every input is attested by something other than the submitting actor: " +
    "a trusted runner for artifacts (test results, coverage, licenses), a named person for approvals. An approval measure names its authorized " +
    "person or people in the goal; the engine checks the attestation's verified signer identity against that policy, not a name asserted inside " +
    "the payload. A trusted runner or another person cannot substitute for the designated approver. Wrong-signer approval evidence is unknown, " +
    "and cannot pass even when its payload says approved. This capability need not use any particular helper or export name. Inputs are content-addressed " +
    "and bound to the exact candidate state they describe, so any verdict can be re-run later and must give the same answer, " +
    "and an agent cannot hand in its own coverage file. A missing, mismatched or unverifiable input makes its measure unknown." +
    " The store keeps every admitted attestation by its hash beside the record that read it, so a verdict can be re-run from the repository alone.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
