# Parent review and independent verification

Reviewed the ledger schema, immutable input/export path, review admission and quarantine integration, report state, cohort carry-forward, CLI and tests. Found and reproduced a conflict-lifetime bug in 0.5.0: required → unresolved → probe-assumption was incorrectly reported resolved and allowed a retained gate. Also identified regex coercion of non-string expectation IDs and an outdated install example. All three were corrected in 0.5.1; the original proof remains preserved.

Independently reproduced the corrected sequence: reporting remains unresolved, gate checks reject it, fresh admission remains blocked, and null/numeric/boolean IDs are rejected. Ran the release smoke script, which packages and installs the harness outside the repository: all 44 behavior tests passed. Independently ran the iteration helper/comparison suites: all 26 tests passed. The current source matches the installed source hashes in proof.json.

No live model validation was performed. Semantic obligation mapping and reviewed-revision identity remain trusted input boundaries as documented. Only the requested harness, helper, plan, documentation and new proof artifacts are included in this change. All 11 unrelated workspace files remain byte-identical and excluded.
