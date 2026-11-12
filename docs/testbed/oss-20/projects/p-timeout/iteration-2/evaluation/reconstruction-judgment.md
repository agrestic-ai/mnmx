# Reconstruction judgment: p-timeout (iteration 2)

PASS on executed scoped cases. No functional non-pass or baseline defect observed.

## Functional evidence

Stable: 12 passed. Repeated extras and new cases are separately mapped in extra-cases.json. Independently extracted frozen original passes the same probes, including pinned local dependencies. This is demonstrated coverage, not proof over every schedule.

| Case | Goal / entry | Previous | Current | Movement |
| --- | --- | --- | --- | --- |
| C01 | p-timeout-resolve/resolve | pass | pass | unchanged |
| C02 | p-timeout-reject/reject | pass | pass | unchanged |
| C03 | p-timeout-timeout/timeout | pass | pass | unchanged |
| C04 | p-timeout-message/message | pass | pass | unchanged |
| C05 | p-timeout-silent/silent | pass | pass | unchanged |
| C06 | p-timeout-fallback/fallback | pass | pass | unchanged |
| C07 | p-timeout-validate/validate | pass | pass | unchanged |
| C08 | p-timeout-clear/clear | pass | pass | unchanged |
| C09 | p-timeout-abort/abort | pass | pass | unchanged |
| C10 | p-timeout-cancel/cancel | pass | pass | unchanged |
| C11 | p-timeout-infinity/infinity | pass | pass | unchanged |
| C12 | p-timeout-clear/clear | pass | pass | unchanged |
| E01 | p-timeout-fallback/fallback | pass | pass | unchanged |
| E02 | p-timeout-clear/clear | pass | pass | unchanged |
| E03 | p-timeout-infinity/infinity | pass | pass | unchanged |

## Quality judgment (separate)

The shared finish function centralizes one-time settlement, timer cleanup, and listener removal (frozen/index.js:5). Cancel throwing and unusual synchronous custom timer adapters lack an explicit scoped contract and are not additional gates.

Inspection judgment only; no pinned judge model or numerical rubric was run. Passing functional probes does not establish production readiness.

## Method, classification and reproduction

plan.md was written from the bundle and acceptance cases before opening frozen source or builder reports. stable-probes.mjs is an exact evaluator/probes.mjs copy; independent-probes.mjs is an exact iteration-1 copy. Candidate tests were not imported. The original archive and dependency tarballs were extracted into fresh temporary directories. commands.log records extraction, Node version and every executed command with raw output. baseline-recheck.json and extra-baseline-recheck.json are plain arrays. reproduce.sh runs the same targets from any working directory. identity-recheck.json verifies bundle, archive, frozen files, suite and copied probes.

No goal refinement is justified: all tested required behavior passes. Clear ignored requirements would remain implementation failures; none was observed. Frozen sources, artifacts, input bundle, stable suite and engine were left unchanged. Independent evaluation uses instruction-only separation on a shared filesystem.
