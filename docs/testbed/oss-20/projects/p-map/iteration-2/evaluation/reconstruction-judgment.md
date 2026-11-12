# Reconstruction judgment: p-map (iteration 2)

PASS on executed scoped cases. No functional non-pass or baseline defect observed.

## Functional evidence

Stable: 11 passed. Repeated extras and new cases are separately mapped in extra-cases.json. Independently extracted frozen original passes the same probes, including pinned local dependencies. This is demonstrated coverage, not proof over every schedule.

| Case | Goal / entry | Previous | Current | Movement |
| --- | --- | --- | --- | --- |
| C01 | p-map-order/order | pass | pass | unchanged |
| C02 | p-map-empty/empty | pass | pass | unchanged |
| C03 | p-map-promises/promises | pass | pass | unchanged |
| C04 | p-map-bound/bound | pass | pass | unchanged |
| C05 | p-map-async-source/async-source | pass | pass | unchanged |
| C06 | p-map-skip/skip | pass | pass | unchanged |
| C07 | p-map-reject/reject | pass | pass | unchanged |
| C08 | p-map-aggregate/aggregate | pass | pass | unchanged |
| C09 | p-map-validate/validate | pass | pass | unchanged |
| C10 | p-map-abort/abort | pass | pass | unchanged |
| C11 | p-map-abort/abort | pass | pass | unchanged |
| E01 | p-map-skip/skip | pass | pass | unchanged |
| E02 | p-map-promises/promises | pass | pass | unchanged |
| E03 | p-map-aggregate/aggregate | fail | pass | fail → pass |

E03 fail → pass is a demonstrated fix on the identical probe: Promise.reject(undefined) with stopOnError:false rejects AggregateError with exactly one undefined reason. The unchanged p-map-aggregate/aggregate contract requires “stopOnError false runs all items and rejects AggregateError containing failures in input order.” Presence wrappers preserve that rejection reason. No refinement is needed.

## Quality judgment (separate)

Presence wrappers in the errors array preserve undefined rejection reasons (frozen/index.js:10–11), addressing E03 without changing the aggregate contract. The compact pump is harder to audit under unusual iterator schedules; exotic async iterator races are explicitly excluded.

Inspection judgment only; no pinned judge model or numerical rubric was run. Passing functional probes does not establish production readiness.

## Method, classification and reproduction

plan.md was written from the bundle and acceptance cases before opening frozen source or builder reports. stable-probes.mjs is an exact evaluator/probes.mjs copy; independent-probes.mjs is an exact iteration-1 copy. Candidate tests were not imported. The original archive and dependency tarballs were extracted into fresh temporary directories. commands.log records extraction, Node version and every executed command with raw output. baseline-recheck.json and extra-baseline-recheck.json are plain arrays. reproduce.sh runs the same targets from any working directory. identity-recheck.json verifies bundle, archive, frozen files, suite and copied probes.

No goal refinement is justified: all tested required behavior passes. Clear ignored requirements would remain implementation failures; none was observed. Frozen sources, artifacts, input bundle, stable suite and engine were left unchanged. Independent evaluation uses instruction-only separation on a shared filesystem.
