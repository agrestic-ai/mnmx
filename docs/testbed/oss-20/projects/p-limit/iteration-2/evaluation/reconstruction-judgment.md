# Reconstruction judgment: p-limit (iteration 2)

PASS on executed scoped cases. No functional non-pass or baseline defect observed.

## Functional evidence

Stable: 10 passed. Repeated extras and new cases are separately mapped in extra-cases.json. Independently extracted frozen original passes the same probes, including pinned local dependencies. This is demonstrated coverage, not proof over every schedule.

| Case | Goal / entry | Previous | Current | Movement |
| --- | --- | --- | --- | --- |
| C01 | p-limit-validate/validate | pass | pass | unchanged |
| C02 | p-limit-arguments/arguments | pass | pass | unchanged |
| C03 | p-limit-bound/bound | pass | pass | unchanged |
| C04 | p-limit-failure/failure | pass | pass | unchanged |
| C05 | p-limit-counts/counts | pass | pass | unchanged |
| C06 | p-limit-resize/resize | pass | pass | unchanged |
| C07 | p-limit-map/map | pass | pass | unchanged |
| C08 | p-limit-clear/clear | pass | pass | unchanged |
| C09 | p-limit-wrapper/wrapper | pass | pass | unchanged |
| C10 | p-limit-clear/clear | pass | pass | unchanged |
| E01 | p-limit-arguments/arguments | pass | pass | unchanged |
| E02 | p-limit-failure/failure | pass | pass | unchanged |
| E03 | p-limit-resize/resize | pass | pass | unchanged |

## Quality judgment (separate)

Array FIFO and explicit active count are easy to follow; slot release pumps waiting work on both fulfillment and rejection (frozen/index.js:5). Array shift can incur linear movement; no complexity contract is stated.

Inspection judgment only; no pinned judge model or numerical rubric was run. Passing functional probes does not establish production readiness.

## Method, classification and reproduction

plan.md was written from the bundle and acceptance cases before opening frozen source or builder reports. stable-probes.mjs is an exact evaluator/probes.mjs copy; independent-probes.mjs is an exact iteration-1 copy. Candidate tests were not imported. The original archive and dependency tarballs were extracted into fresh temporary directories. commands.log records extraction, Node version and every executed command with raw output. baseline-recheck.json and extra-baseline-recheck.json are plain arrays. reproduce.sh runs the same targets from any working directory. identity-recheck.json verifies bundle, archive, frozen files, suite and copied probes.

No goal refinement is justified: all tested required behavior passes. Clear ignored requirements would remain implementation failures; none was observed. Frozen sources, artifacts, input bundle, stable suite and engine were left unchanged. Independent evaluation uses instruction-only separation on a shared filesystem.
