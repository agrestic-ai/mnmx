// A named person's approval is mechanical: an authorized person's attestation
// exists for this exact change. So a required sign-off can gate.
import { approval, goal } from "../../src/index.ts";

export default goal({
  id: "security.signoff",
  statement: "Changes to authentication are reviewed by security.",
  owner: "role:security-lead",
  hold: true,
  measure: approval(["op:sec-lead", "op:sec-deputy"], "approval:security"),
  nextReview: { evidence: "a change touches auth/" },
});
