# Goal refinements for iteration 3

These changes respond to iteration 2's independent evaluation. The exact input
delta is preserved in [goal-refinements.diff](goal-refinements.diff). The builder
receives only the resulting `goals/` tree, not this report, prior code, or probe
implementations.

| Goal | Refinement and reason |
| --- | --- |
| inputs.attested | Approval policy names authorized people and checks the verified attester identity, not a payload assertion. A runner or another person cannot substitute; such evidence is unknown. No particular helper name is required. The previous goal required named-person approval but did not spell out the signer-policy boundary. |
| records | Agent accountability resolves to a person through trusted harness identity information, rejecting agent/runner/unknown identities before mutation. The person requirement already existed; this makes its validation boundary explicit. End-to-end chain verification checks previous links and both signatures. |
| git.truth | Batch appends must preserve chain order, or refuse multiple records for one chain. Validation precedes mutation; invalid batches change no records, claims or heads. Both stores share these guarantees. This closes the previously implicit batch case. |
| submit | Every named target gets its own signed outcome on its chain. Head, target records and claim completion commit atomically; retries recover the complete outcome. The old goal specified a union of holds but left per-target history implicit. |
| claims | Expiry ends permission to checkpoint or land under the claim, even before its ref is released. Reacquisition is required, and ownership/expiry are checked at the landing boundary. This is an explicit design choice resolving an ambiguity, not a retroactive failure assigned to iteration 2. |
| build.tests | Behavioral conformance includes all these cases, failure-state invariants, and judgment-backed hold rejection. Passing test counts alone are insufficient evidence. |

The existing prohibition on judgment-backed holds remains unchanged in goal.unit:
it was already explicit. The test goal now calls for a corresponding refusal
case. Measure identity remains input/version/unit with author-managed version
bumps; no source-code identity requirement is added to match an obsolete checklist.

No API signatures, implementation source, or prior test code were added to the
builder's inputs. The original engine is not being fixed in this experiment; its
mechanical-hold baseline does not establish conformance with the revised goals.
