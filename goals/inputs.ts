import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "inputs.attested",
  statement: "Measures are only as honest as what they read, so every input is attested by something other than the submitting actor and bound to the exact candidate state it describes.",
  hold: { max: 2 }, // acceptance entries no passing test names yet
  target: 0,
  measure: demonstrated,
  acceptance: {
    attesters: "A trusted runner attests artifacts (test results, coverage, licenses) and a named person attests approvals. An agent cannot hand in its own coverage file.",
    "approver-policy": "An approval measure names its authorized person or people in the goal. The engine checks the attestation's verified signer identity against that policy, not a name asserted inside the payload.",
    "no-substitute": "A trusted runner or another person cannot substitute for the designated approver. Wrong-signer approval evidence is unknown, and cannot pass even when its payload says approved. This capability need not use any particular helper or export name.",
    bound: "Inputs are content-addressed and bound to the exact candidate state they describe, so any verdict can be re-run later and must give the same answer.",
    unknown: "A missing, mismatched or unverifiable input makes its measure unknown.",
    kept: "The store keeps every admitted attestation by its hash beside the record that read it, so a verdict can be re-run from the repository alone.",
  },
  serves: ["compliance.monitored"],
});
