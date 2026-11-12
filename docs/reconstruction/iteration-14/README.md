# Iteration14 independent evaluation

**Not conformant:** candidate passes all 42 established semantic cases and K01–K07 total-work/rebuild checks, but8 observable isolated faults survive their named unchanged shipped tests. Keep goals unchanged; these are implementation/test omissions. The coordinator dispatched a fresh iteration 15 from the unchanged bundle without coaching.

Frozen candidate SHA256: `d971629f24b8c7ec59585c853bd1878037659b5068f6971efc61c76e0230fd14`.

## Main artifacts

- `plan.md`, `acceptance-freeze.json`, and `../replay-conformance/shared-suite/`: acceptance frozen before candidate exposure; old42 assertions unchanged; stable K01–K07/F01–F06 added.
- `reconstruction-judgment.md`, `coverage-by-goal.md`, `gap-classification.md`, `quality-rubrics.md`: decision, scope, limitations and separate evaluator quality judgments. No pinned judge execution claimed.
- `probe-results.json`, `extra-probe-results.json`, `default-probe-results.json`: candidate 42 pass; corresponding original files show39 pass and reproduced X10/X11/X24 baseline defects.
- `measurement.json`, `baseline.json`, `trusted-reporter-adapter.patch`: trusted 16-hold results. Raw reporter-format mismatch preserved separately; only extracted trusted runner parser was adapted.
- `shipped-tests.log`, `test-tag-inventory.json/md`: 119 actual passing runtime tests, 111 tagged tests, fixture/action/exact assertion references and explicit clause gaps. `goal-clause-scaffold.json` parses127 actual goal entries (111 package, 16 pilot); the rough preexposure scaffold is retained as `goal-clause-scaffold-preexposure.json` and is not an acceptance oracle.
- `mutation-results.json`, `mutation-controls.json`, `mutants/`: 36 isolated executable mutations; 27 credited named observable assertion kills, 1 noncredited contract check, 8 observable survivors. Every unchanged test file hash, compiled mutation patch, baseline/mutant TAP and independent positive/negative control is preserved. No test repairs are credited.
- `git-atomic-results.json`: independent two-target actual-Git transaction failure after valid evaluation data, with live claim and evidence, plus valid successful write control. Every authoritative ref/claim/input admission remains unchanged on failure.
- `cost-results.json`, `cost-single-submit-results.json`, `cost-complete-results.json`: four retained histories on both stores, equal relevant state/changes/output, cold/history/analytics separated, complete v2 native/AST work counters. K05–K07 invalidation/rebuild checks pass. Synthetic retained prefixes are signed store-level observation fixtures; current states and writes use public engine operations.
- `instrumentation/`, `instrumentation-v2/`: compiled before/after bytes, hashes and unified patches. V2 adds object-rest and native object enumeration accounting; source/tests/goals remain unchanged.
- `instrumented*-results.json`: unchanged42-case semantic assertions pass after both instrumentation versions.
- `evaluation-integrity.json`, `source-quality-inventory.json`: archive/source identity and static module/export reference audit.
- `reproduction.log`, `reproduction-supplement.log`, `reproduction-summary.json`: fresh-extraction repeat and equivalence checks.

## Reproduce all evidence

Requires Node26, Git with merge-tree and the cached pinned development packages. No network or external pilot is needed.

```sh
cd /Users/kyle/Code/agrestic/docs/reconstruction/iteration-14
./reproduce.sh
```

The script creates fresh temporary extractions of candidate and original, installs pinned dependencies offline with scripts disabled, applies the narrow trusted reporter patch to the original harness, runs measurement and all 42 cases on both, captures shipped runtime titles, instruments compiled candidate files, runs the same42 assertions after instrumentation, reruns all 36 unchanged-test mutants and 8 independent controls, checks real-Git multi-target rollback, regenerates clause and quality inventories, and executes all cost matrices and integrity checks. Real-Git4096 cold rebuilds deliberately read full histories and take materially longer than warm operations.

Expected results: candidate 42 pass; baseline 39 pass/X10/X11/X24 fail; trusted 16 holds pass; 119 shipped tests pass; K01–K07 pass; 36 executable mutants yield27 credited named assertion kills, 1 noncredited contract check and 8 survivors. Requirement failures are recorded in JSON rather than causing semantic suite harness crashes.

Evidence paths inside logs may name temporary directories. The archive, adapters, scripts, patches and assertions in this directory reproduce them. Original TypeScript/test/goal files are never modified; instrumentation/mutants are separate compiled extractions. Builder/evaluator separation was instruction-based, not a filesystem security sandbox. External pilot milestones remain separately not demonstrated under the user-confirmed package-conformance scope.

Original K01–K07/F01–F06 statuses are untested; see baseline-evaluation-notes.md and original-additional-disposition.json. The 42-case baseline does not cover these new cases. Counter sensitivity is independently demonstrated in cost-positive-control.json using an evaluator-only behavior-preserving redundant-prefix mutant.

Fresh reproduction completed through sequential recovery, not an uninterrupted initial shell success. The initial shell exited 2 after the completed full-history matrix; the immutable completion and supplementary stages exited 0. Final script passes `sh -n` and has SHA256 `65a833323aae364fa7440f5f4f2d4dc3558a0dfdc6f8dc2462a62eb082f135f6`. All final script command families are accounted for in reproduction-summary.json; raw repeated evidence is preserved in reproduction-evidence/. V1 cross-run differences are limited to constant Git preparation iterator/object-spread counts, flat across all history sizes; V2 counters match exactly.
