# Deeper cohort: interpreted results

All goals and checks were frozen before live Terra builds. Repairs received visible and independent Sol findings only. Heldout checks ran after all live repair loops ended. Every attempt is retained.

| Project | Attempts | Visible first → final | Heldout first → final | Sol first → final | Final evaluated acceptance |
| --- | --- | --- | --- | --- | --- |
| durable-queue | 1 | 10/10 → 10/10 | 10/10 → 10/10 | pass → pass | pass |
| incremental-build | 1 | 10/10 → 10/10 | 10/10 → 10/10 | pass → pass | pass |
| stateful-service | 2 | 10/10 → 10/10 | 10/10 → 10/10 | fail → pass | pass |
| parser-formatter | 2 | 10/10 → 10/10 | 10/10 → 10/10 | fail → pass | pass |
| task-app | 1 | 10/10 → 10/10 | 10/10 → 10/10 | pass → pass | pass |

## Infrastructure correction

The original service probe process could not bind loopback (listen EPERM). Those raw rows and driver verdicts remain untouched. The service artifacts with environmentRecheck paths in analysis.json were separately rechecked using the unchanged registered suite in an environment permitting local HTTP; artifact and probe hashes match. The table uses those explicit rechecks. Permission failures are not counted as product failures, and environment-only unchanged continuations are not repairs. Raw results.md/summary.json remain available to audit the original driver behavior.

## Protocol correction

Two repaired-artifact Sol reviews returned the unsupported word accept. The live drivers correctly stopped with protocol errors. The same reviewers appended schema-only pass corrections outside the preserved run, retaining original hashes, findings and evidence. Interpreted results include these fully checked frozen attempts even though the raw driver never appended them to its completed-attempt list. Neither original responses nor driver records were rewritten.

## Interpretation

Visible repair success counts initially failing visible suites that become green. Review repair success separately counts an initial reproduced scoped Sol failure followed by passing review. Heldout recovery is reported independently; heldout regressions include every pass→nonpass transition, including intermediate failures. Finite acceptance is not proof of full feature completeness. These are scoped functional adaptations, not full upstream recreations, and instruction-based filesystem isolation is not a sandbox.

Totals: 7 preserved attempts; 0 visible-suite repair successes; 2 reviewed-failure recoveries; 0 heldout recoveries; 0 visible and 0 heldout regressions; 0 unchanged environment-only continuations.
