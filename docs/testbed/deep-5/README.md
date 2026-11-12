# Five-project deeper cohort

This cohort raises behavioral depth rather than package count. The projects are scoped functional adaptations inspired by open-source projects, not claims to recreate their complete APIs. Each evaluator/source directory records upstream evidence and license; the evaluator evidence map distinguishes those sources from deliberately specified benchmark behavior. Original package tests are not a baseline for these changed public contracts.

| Benchmark | Depth |
| --- | --- |
| durable-queue | Durable lifecycle, leases, stale acknowledgements, retries and restart |
| incremental-build | Graph validation, cache invalidation, dependency outputs and transactional failure |
| stateful-service | HTTP workflows, durable idempotency, optimistic concurrency and failed writes |
| parser-formatter | Nested grammar, errors, collisions, Unicode and roundtrip invariants |
| task-app | Editing, filters, persistence, undo and actual accessible browser interface |

The bundle is the entire builder input. Visible and held-out cases are separately registered against the same acceptance entries. Initial Terra builds receive only bundle/workspace paths. Repairs receive visible failures and scope-grounded Sol findings. Both goals and all cases are hashed before dispatch. No changing requirements or weakening cases to make an artifact pass.

Each project has one initial build and at most two repairs. Fresh Terra and Sol agents handle each per-project phase; agents may batch independent projects. Live agents communicate through the existing filesystem handoff protocol. A coordinator must actually dispatch the requested model—running the Node CLI does not itself invoke a model provider.

Sol must read all scope exclusions before reviewing, reproduce blocking findings, cite an existing goal/entry, quote its exact acceptance text, and explain why the finding is in scope. Quote and evidence-file presence are mechanically enforced; semantic correctness remains an independent review judgment. Unknown or excluded expectations are observations and cannot block acceptance.

Held-out checks run **after every live loop ends**, on every frozen initial and repaired artifact. Neither their results nor their source are supplied to live builders/reviewers. This avoids using final evaluation as repair training. Shared-filesystem isolation is instruction-based, not an operating-system sandbox.

Every attempt retains candidate files/archive, logs, per-case results, Engine.check measurement/attestations, review evidence, feedback and model handoff receipts. Same-ID transitions record visible and held-out improvements and regressions separately. A repair that passes visible checks but fails held-out checks is not full benchmark acceptance. Raw case totals are not feature completeness percentages.

```sh
npm run testbed:deep -- prepare docs/testbed/deep-5/series-1
npm run testbed:deep -- run docs/testbed/deep-5/series-1
# Coordinator dispatches fresh agents for pending requests during run:
npm run testbed:deep -- pending docs/testbed/deep-5/series-1
# Only after live loops end:
npm run testbed:deep -- heldout docs/testbed/deep-5/series-1
npm run testbed:deep -- seal docs/testbed/deep-5/series-1
npm run testbed:deep -- report docs/testbed/deep-5/series-1
```

Prepare refuses to overwrite a series. Run refuses an existing output. Held-out execution supports resuming completed per-attempt evaluations without rewriting them. Seal refuses overwriting its manifest; report verifies sealed histories and frozen inputs before regenerating derived results.

## This run's recovery and reporting

[Results](results.md) distinguish product fixes from environmental and response-protocol failures. The original service subprocess lacked loopback permissions; run the append-only `deep-environment.mjs <series>` command with permitted local HTTP access to reproduce its explicitly labeled rechecks. The original service/parser repaired reviews used unsupported `accept`; schema-only correction records remain separate from original responses. `deep-heldout.mjs <series>` includes every completed frozen mechanical check, even if a subsequent response error stopped the outer driver before appending its attempt summary. It still refuses to run while any live driver is active.

After those evaluations, use the original seal command and `node scripts/testbed/deep-report.mjs <series>` for interpreted results. It first verifies raw histories, then validates recheck equivalence and corrected review evidence. Raw reports remain available alongside interpreted reports. `driver-source/` records the exact executed live driver version; `supplemental-source/` records the recovery/reporting tools. Do not overwrite a sealed project directory to replay: use a temporary candidate copy and write new evidence outside the sealed histories.
