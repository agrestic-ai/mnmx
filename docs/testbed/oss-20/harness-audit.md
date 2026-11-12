# Harness audit

Audited `scripts/testbed/replay.mjs`, `replay.test.mjs`, and `report.mjs` against the archived twenty-project protocol and sample mitt cycle evidence. No engine source, requirements, expected probe results, or archived cycle evidence was changed by this audit.

## Findings and fixes

1. **Reports could present stale green gates.** The report read `measurement.json` without comparing it to the current evaluation or frozen artifact. Changing or deleting passing evidence after a successful gate left the old verdict visible. Measurements now record hashes of the stable and supplemental suites/results, archive and identity files, all included evaluation files, engine source, and harness source. Reports verify those bindings plus bundle/frozen-file manifests before showing a verdict; old or changed measurements display `Stale — rerun gate`. Raw case counts remain observations from the current results and are not certified verdicts.
2. **Frozen-file verification was optional.** An artifact identity with no `files` field skipped checking the evaluated tree. Gate now requires a nonempty file manifest. Freeze also verifies the extracted tree against the builder output manifest before returning success.
3. **Assessment provenance omitted the evidence from the candidate seed.** Different reports for the same artifact originally used the same subject. This is legitimate artifact identity behavior in the engine, not an engine defect. The testbed now includes exact assessment evidence identity in its seed so independently signed testbed acceptance inputs are distinguishable across changed evidence, harnesses, or engine revisions.

## Validation

`node --test scripts/testbed/replay.test.mjs` passes all four tests. The temporary real-engine fixture reproduces a successful gate, deletes a required passing result, verifies that the previous measurement is rejected as stale, and confirms that a new gate fails with a different assessment subject. The fixture additionally confirms rejection of absent artifact file manifests, frozen file tampering, and suite tampering; failed supplemental evidence blocks otherwise passing stable evidence. Existing unit checks cover failed/missing cases sharing an acceptance entry, duplicate results/cases, changed mappings, unknown probes, and non-executed statuses.

The fixture uses only temporary files and leaves archived results untouched. After this harness change, regenerate cycle gates and then run `node scripts/testbed/report.mjs`; older measurements intentionally require regeneration.

## Boundaries

The harness validates declared evidence and local integrity, not the truth of evaluator claims. It does not execute probes itself, authenticate model identity, prove fresh-context isolation, or independently establish that goals capture every upstream behavior. Human/evaluator review of plans, commands, baseline checks, and judgments remains necessary. The recorded isolation is instruction-only on a shared filesystem.

Hashes and identity JSON live in the same writable tree. Coordinated replacement of artifacts, manifests, results, and measurements can defeat these local consistency checks; they are not an external trust anchor. Archive bytes and frozen-tree contents each have identities, but gate does not re-extract the archive to prove their equivalence; normal freeze now checks that relationship. The manifest policy excludes `node_modules`, `.git`, `dist`, and `.DS_Store`, so these checks do not certify dependency installations or generated outputs. Attestation keys are generated per gate invocation; cryptographic signature bytes are not reproducible across reruns, while content hashes and verdict semantics are reproducible for unchanged included inputs.
