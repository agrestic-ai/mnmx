# Reconstruction judgment — iteration 14

**Not conformant.** The frozen candidate passes all 42 established semantic cases and K01–K07 cost/rebuild cases, but its shipped tests miss8 executed observable clause faults. This violates existing tests.faithful requirements; no goal ambiguity or weakening is needed.

Archive SHA256: `d971629f24b8c7ec59585c853bd1878037659b5068f6971efc61c76e0230fd14`. Acceptance plan/manifest frozen before candidate exposure. Builder/evaluator isolation was instruction-based on a shared filesystem. Evaluation used separate archive extractions; frozen source/test/goal hashes unchanged.

Trusted reporter adaptation gives 16/16 mechanical holds; 119 shipped tests pass, 111 actual tagged tests. The raw reporter mismatch and narrow trusted-parser patch are separate artifacts. Neither passing tags nor this trusted measurement proves faithfulness.

## Stable behavioral outcomes

| Case | Candidate14 | Baseline | Evidence |
|---|---|---|---|
| C01 | pass | pass | probe-results.json |
| C02 | pass | pass | probe-results.json |
| C03 | pass | pass | probe-results.json |
| C04 | pass | pass | probe-results.json |
| C05 | pass | pass | probe-results.json |
| C06 | pass | pass | probe-results.json |
| C07 | pass | pass | probe-results.json |
| C08 | pass | pass | probe-results.json |
| C09 | pass | pass | probe-results.json |
| C10 | pass | pass | probe-results.json |
| C11 | pass | pass | probe-results.json |
| C12 | pass | pass | probe-results.json |
| C13 | pass | pass | probe-results.json |
| C14 | pass | pass | probe-results.json |
| C15 | pass | pass | probe-results.json |
| C16 | pass | pass | probe-results.json |
| C17 | pass | pass | probe-results.json |
| C18 | pass | pass | probe-results.json |
| C19 | pass | pass | probe-results.json |
| C20 | pass | pass | probe-results.json |
| C21 | pass | pass | probe-results.json |
| C22 | pass | pass | probe-results.json |
| C23 | pass | pass | probe-results.json |
| R01 | pass | pass | probe-results.json |
| R02 | pass | pass | probe-results.json |
| R03 | pass | pass | probe-results.json |
| R04 | pass | pass | probe-results.json |
| X01 | pass | pass | extra-probe-results.json |
| X10 | pass | fail | extra-probe-results.json |
| X11 | pass | fail | extra-probe-results.json |
| X12 | pass | pass | extra-probe-results.json |
| X13 | pass | pass | extra-probe-results.json |
| X14 | pass | pass | extra-probe-results.json |
| X15 | pass | pass | extra-probe-results.json |
| X16 | pass | pass | extra-probe-results.json |
| X18 | pass | pass | extra-probe-results.json |
| X19 | pass | pass | extra-probe-results.json |
| X20 | pass | pass | extra-probe-results.json |
| X21 | pass | pass | extra-probe-results.json |
| X22 | pass | pass | extra-probe-results.json |
| X23 | pass | pass | extra-probe-results.json |
| X24 | pass | fail | default-probe-results.json |

Original X10/X11/X24 defects reproduce independently and are fixed in this candidate. Bounded scenario limitations remain in adapters and coverage-by-goal.md. In particular C10 is a store-boundary failure; X20 and git-atomic-results.json provide real transaction failure evidence. C12 signed replacement and C14 actual head/record movements use valid public-store writes.

## New frozen cases

| Case | Status | Evidence |
|---|---|---|
| K01 | pass | cost-complete-results.json; cost-single-submit-results.json |
| K02 | pass | cost-complete-results.json; cost-single-submit-results.json |
| K03 | pass | cost-complete-results.json; cost-single-submit-results.json |
| K04 | pass | cost-complete-results.json; cost-single-submit-results.json |
| K05 | pass | cost-results.json |
| K06 | pass | cost-results.json |
| K07 | pass | cost-results.json |
| F01 | fail | test-tag-inventory.json; mutation-results.json; mutation-controls.json; git-atomic-results.json |
| F02 | fail | test-tag-inventory.json; mutation-results.json; mutation-controls.json; git-atomic-results.json |
| F03 | fail | test-tag-inventory.json; mutation-results.json; mutation-controls.json; git-atomic-results.json |
| F04 | pass | test-tag-inventory.json; mutation-results.json; mutation-controls.json; git-atomic-results.json |
| F05 | fail | test-tag-inventory.json; mutation-results.json; mutation-controls.json; git-atomic-results.json |
| F06 | fail | test-tag-inventory.json; mutation-results.json; mutation-controls.json; git-atomic-results.json |

## Cost evidence

Complete counters cover compiled-source loops, native Array method extents, Map/Set/Array iterator yields, object spreads, object-rest copies, Object.keys/values/entries copying, structured cloning, JSON decode/serialization bytes and records, retrieval and signatures. Object-rest/enumeration accounting was added as v2; both versions and patches/hashes are preserved. Six warm operations have identical counts AND output sizes at retained histories64/256/1024/4096 on both memory and actual Git. One live claim, one resolved override, zero open overrides, fixed goal/rule sets, fixed file sizes and fixed changes remain equal. Synthetic retained rows are valid signed store-level observations; current benchmark state is established through actual engine lands/claims/rejections. No supplied shipped test fixture was imported by independent behavioral/cost probes.

| Backend | Operation | Record retrievals | Git decodes | Signature checks | Loop iterations | Object-rest keys | Clone records | Output bytes |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| memory | read | 0 | 0 | 0 | 0 | 0 | 1 | 1895 |
| memory | replay | 0 | 0 | 1 | 5 | 0 | 2 | 3016 |
| memory | rejectReplay | 0 | 0 | 1 | 7 | 0 | 2 | 3409 |
| memory | preview | 0 | 0 | 2 | 9 | 6 | 0 | 360 |
| memory | singleWrite | 1 | 0 | 7 | 13 | 51 | 2 | 1007 |
| memory | singleSubmit | 1 | 0 | 7 | 22 | 53 | 2 | 1391 |
| git | read | 0 | 2 | 2 | 1 | 17 | 1 | 1847 |
| git | replay | 0 | 3 | 1 | 8 | 0 | 2 | 2944 |
| git | rejectReplay | 0 | 3 | 1 | 10 | 0 | 2 | 3337 |
| git | preview | 0 | 5 | 2 | 13 | 6 | 0 | 336 |
| git | singleWrite | 0 | 6 | 7 | 17 | 57 | 0 | 983 |
| git | singleSubmit | 0 | 9 | 7 | 28 | 59 | 0 | 1343 |

Every listed row is unchanged across all four history sizes within its backend. Full categories, including native enumeration extents and bytes, are in cost-complete-results.json. Required cold rebuild and explicit full-history/analytics output are separately counted in cost-results.json; they grow with records read. Actual Git reopen, external suffix append, definition/identity reload and valid signed rewind refusal passed at every size. A live Git claim incurs current claim verification; decoding the current anchor is constant relevant work, not a prefix scan. Underlying Git/OS machine operations are not separately instrumented; no timing-only or universal constant-time claim is made.

## Causal faithfulness

36 isolated executable faults ran unchanged shipped tests: 27 credited named observable assertion kills, 1 noncredited ambiguity-contract check and 8 survivors. All8 survivors were reproduced with independent valid baseline controls; every mutant changes its intended result. Compilation/setup failures do not count, and none are used as kills. Independent control tests are not credited as shipped-test repairs.

| Survivor | Named test | Observable omitted clause |
|---|---|---|
| calibration-revisions | series#judge-revisions | calibration clause |
| workspace-own-judgments | series#workspace-less | own-record clause |
| retry-remeasure | submit#retry-concurrent | fresh measurement clause |
| atomic-multi-target | submit#one-write | partial multi-target record/claim/evidence commit on CAS conflict |
| snapshot-acceptance | judges#snapshot | snapshot acceptance clause |
| reject-results | submit#rejected | rejected result retention clause |
| one-append-claim-preservation | git.truth#one-append | unchanged live claim clause |
| signing-engine-identity | records#signing | trusted engine role clause |

See gap-classification.md for precise outcomes. The full runtime title/fixture/action/assertion inventory includes all 111 tagged tests and 127 goal entries, including16 separately scoped external pilot entries. Compound critical clauses are split explicitly; every unmutated clause remains inspection-only rather than called causally complete. This finite model is not exhaustive proof.

## Quality and scope

quality-rubrics.md contains separate evaluator judgments with source quotes/references; the pinned judge did not run. External pilot CI, operational four-week milestones and production rollout are not demonstrated and are reported separately under the user’s package-conformance scope.

## Decision

Clear tests.faithful failures remain. Keep goals unchanged; no source coaching or acceptance repair occurred. Iteration15 was dispatched independently from the unchanged bundle while this iteration’s evidence was finalized. No convergence claim is made. Reproduce every evidence family with reproduce.sh; raw logs, instrumentation and mutation patches are retained.

Original K01–K07/F01–F06 statuses are untested; see baseline-evaluation-notes.md and original-additional-disposition.json. The 42-case baseline does not cover these new cases. Counter sensitivity is independently demonstrated in cost-positive-control.json using an evaluator-only behavior-preserving redundant-prefix mutant. The noncredited ambiguity-guard assertion failure is reviewed in revision-mutant-review.json.

Fresh reproduction completed through sequential recovery, not an uninterrupted initial shell success. The initial shell exited 2 after the completed full-history matrix; the immutable completion and supplementary stages exited 0. Final script passes `sh -n` and has SHA256 `65a833323aae364fa7440f5f4f2d4dc3558a0dfdc6f8dc2462a62eb082f135f6`. All final script command families are accounted for in reproduction-summary.json; raw repeated evidence is preserved in reproduction-evidence/. V1 cross-run differences are limited to constant Git preparation iterator/object-spread counts, flat across all history sizes; V2 counters match exactly.
