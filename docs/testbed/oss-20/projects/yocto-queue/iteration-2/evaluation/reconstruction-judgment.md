# Reconstruction judgment: yocto-queue (iteration 2)

PASS on executed scoped cases. No functional non-pass or baseline defect observed.

## Functional evidence

Stable: 10 passed. Repeated extras and new cases are separately mapped in extra-cases.json. Independently extracted frozen original passes the same probes, including pinned local dependencies. This is demonstrated coverage, not proof over every schedule.

| Case | Goal / entry | Previous | Current | Movement |
| --- | --- | --- | --- | --- |
| C01 | yocto-queue-empty/empty | pass | pass | unchanged |
| C02 | yocto-queue-fifo/fifo | pass | pass | unchanged |
| C03 | yocto-queue-peek/peek | pass | pass | unchanged |
| C04 | yocto-queue-values/values | pass | pass | unchanged |
| C05 | yocto-queue-iterate/iterate | pass | pass | unchanged |
| C06 | yocto-queue-clear/clear | pass | pass | unchanged |
| C07 | yocto-queue-drain/drain | pass | pass | unchanged |
| C08 | yocto-queue-partial-drain/partial-drain | pass | pass | unchanged |
| C09 | yocto-queue-refill/refill | pass | pass | unchanged |
| C10 | yocto-queue-partial-drain/partial-drain | pass | pass | unchanged |
| E01 | yocto-queue-partial-drain/partial-drain | pass | pass | unchanged |
| E02 | yocto-queue-refill/refill | pass | pass | unchanged |
| E03 | yocto-queue-iterate/iterate | pass | pass | unchanged |

## Quality judgment (separate)

Linked nodes release the consumed head and clear the tail on empty; iteration is observational and drain removes only yielded items (frozen/index.js:1). All code is compressed onto one line, reducing readability; no source-style rubric is specified.

Inspection judgment only; no pinned judge model or numerical rubric was run. Passing functional probes does not establish production readiness.

## Method, classification and reproduction

plan.md was written from the bundle and acceptance cases before opening frozen source or builder reports. stable-probes.mjs is an exact evaluator/probes.mjs copy; independent-probes.mjs is an exact iteration-1 copy. Candidate tests were not imported. The original archive and dependency tarballs were extracted into fresh temporary directories. commands.log records extraction, Node version and every executed command with raw output. baseline-recheck.json and extra-baseline-recheck.json are plain arrays. reproduce.sh runs the same targets from any working directory. identity-recheck.json verifies bundle, archive, frozen files, suite and copied probes.

No goal refinement is justified: all tested required behavior passes. Clear ignored requirements would remain implementation failures; none was observed. Frozen sources, artifacts, input bundle, stable suite and engine were left unchanged. Independent evaluation uses instruction-only separation on a shared filesystem.
