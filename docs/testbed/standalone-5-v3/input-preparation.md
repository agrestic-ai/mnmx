# Version 3 input preparation

All five goal bundles remain byte-for-byte identical to version 2. Seven admitted reviewer probes are copied unchanged into visible seed suites: jq2, Ninja3, Kanboard1, Mermaid1, Memcached0. Their prior paired-original validation is referenced by exact path and hash in each `checks/retained-probes.json`. Seeds remain evaluator-only, outside the builder goal bundles.

Mermaid adopts the validated rendered-marker and loop-label calibration as its new frozen evaluation. The inherited case ID revisions and exact calibration diff are retained under its `evidence/calibration-from-v2/`. Other contract suites are unchanged. No previous scores, inputs or artifacts were edited.

All contract cases and retained probes were executed against the same pinned originals. Every acceptance entry has coverage in both splits, and all registered case IDs are disjoint. Kanboard case19 in each split remains the expected original ordering defect; no failures are suppressed. Input adapters and check/goal bytes remained unchanged during baseline execution.

| Project | Contract visible | Retained visible | Held-out | Input manifest SHA-256 |
|---|---:|---:|---:|---|
| jq | 30/30 | 2/2 | 31/31 | `1c575f11f6b28d7fae18e9dcdd1f361801bd82d8c7c9b6746da360d6a7e69895` |
| ninja | 26/26 | 3/3 | 26/26 | `0abeb80a6bbfe17113dac48f07b9a61a7dbb860bc70c06540554e6e0aa42713c` |
| memcached | 26/26 | 0/0 | 26/26 | `c3bc6cc1ab99cc8cfc636b880203bde4a17018ef46630d7b337d15eb920dc257` |
| kanboard | 21/22 | 1/1 | 21/22 | `cf040b68c1e72a44a0c79f59ff3cecc6f16ac4d0ca6e74fc548822a587520cb2` |
| mermaid | 22/22 | 1/1 | 22/22 | `e58a2225669bfe51e0e991f06c6ee80ae74a6654e9901aabb6a506c02c8c4e4e` |

Aggregate canonical manifest SHA-256: `0480c4e3dab1d92ece17f9bd2f99133e5775c257de98da5192961b7bbec348d9` over 72 goal/check/original input files. Canonical encoding is JSON with sorted keys and separators `,` and `:`; aggregate keys are `<project>/<relative input path>`. Individual file hashes live in each `evidence/freeze.json`. Config is intentionally excluded so the parent can wire the new reviewer adapter and runtime before dispatch.

The visible total is 133 cases including seven seeds; held-out total is 127. Original baseline outcome is 258/260, with only the two documented Kanboard expected failures. All seven retained probes pass.

The standalone wrapper verifies every seed SHA-256, runs the same `.mjs` file with `TARGET_DIRECTORY` as argv[2], validates its exact `{status,detail}` JSON, and emits mapped case rows. Nonzero execution, malformed JSON, changed source, or infrastructure observations are classified as infrastructure, never pass. It changes no target files.

No live build, reviewer, or manual candidate implementation was dispatched during preparation. Parent wiring and live run manifests remain to be created. Historical v1/v2 tracked trees were verified unchanged with `git diff --quiet`.
