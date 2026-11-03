import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "inputs.attested",
  statement: "Measures are only as honest as what they read, so every input is attested by something other than the submitting actor and bound to the exact candidate state it describes.",
  hold: { max: 0 }, // every acceptance entry is demonstrated by a passing test
  measure: demonstrated,
  acceptance: {
    attesters: "A trusted runner attests artifacts (test results, coverage, licenses) and a named person attests approvals. An input signed by the submitting actor or the accountable person, other than their own approval, is not admitted.",
    "approver-policy": "An approval measure names its authorized person or people in the goal, and the engine checks the attestation's verified signer against that list, not a name asserted inside the payload.",
    "no-substitute": "Neither a runner nor another person can stand in for a named approver: an approval signed by anyone else is unknown, whatever its payload says.",
    bound: "Inputs are content-addressed and bound to the exact candidate state they describe; evidence about any other state is not admitted.",
    unknown: "A missing, mismatched or unverifiable input makes its measure unknown.",
    replay: "A verdict re-run later from the inputs its record names, read back from the store, gives the same answer.",
  },
  serves: ["compliance.monitored"],
});
