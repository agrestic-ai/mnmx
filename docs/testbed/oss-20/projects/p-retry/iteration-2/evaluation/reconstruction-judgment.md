# Reconstruction judgment: p-retry (iteration 2)

PASS on executed scoped cases. No functional non-pass or baseline defect observed.

## Functional evidence

Stable: 12 passed. Repeated extras and new cases are separately mapped in extra-cases.json. Independently extracted frozen original passes the same probes, including pinned local dependencies. This is demonstrated coverage, not proof over every schedule.

| Case | Goal / entry | Previous | Current | Movement |
| --- | --- | --- | --- | --- |
| C01 | p-retry-success/success | pass | pass | unchanged |
| C02 | p-retry-retry/retry | pass | pass | unchanged |
| C03 | p-retry-exhaust/exhaust | pass | pass | unchanged |
| C04 | p-retry-zero/zero | pass | pass | unchanged |
| C05 | p-retry-abort-error/abort-error | pass | pass | unchanged |
| C06 | p-retry-hook/hook | pass | pass | unchanged |
| C07 | p-retry-policy/policy | pass | pass | unchanged |
| C08 | p-retry-signal/signal | pass | pass | unchanged |
| C09 | p-retry-validate/validate | pass | pass | unchanged |
| C10 | p-retry-wrapper/wrapper | pass | pass | unchanged |
| C11 | p-retry-type-error/type-error | pass | pass | unchanged |
| C12 | p-retry-retry/retry | pass | pass | unchanged |
| E01 | p-retry-hook/hook | pass | pass | unchanged |
| E02 | p-retry-policy/policy | pass | pass | unchanged |
| E03 | p-retry-validate/validate | pass | pass | unchanged |
| E04 | p-retry-retry/retry | pass | pass | unchanged |
| N01 | p-retry-validate/validate | new | pass | new case |

N01 is NEW and maps to p-retry-validate/validate. Iteration-2 bundle/README.md expressly says “null or undefined selects the default of 10.” It executes failures 1–10 then success on attempt 11 with minTimeout:0. Both candidate and original pass. Cycle 1 did not specify null handling; its exploratory null difference was ambiguity/evaluator assumption, not a retroactive cycle-1 failure. E03 remains the exact prior boolean/NaN/negative-Infinity case.

## Quality judgment (separate)

The retry loop keeps hook/policy ordering explicit and preserves receiver forwarding (frozen/index.js:4–6). Nullish retries defaulting is explicit (line 3). TypeError network detection is excluded, so universal TypeError stopping is valid within scope.

Inspection judgment only; no pinned judge model or numerical rubric was run. Passing functional probes does not establish production readiness.

## Method, classification and reproduction

plan.md was written from the bundle and acceptance cases before opening frozen source or builder reports. stable-probes.mjs is an exact evaluator/probes.mjs copy; independent-probes.mjs is an exact iteration-1 copy. Candidate tests were not imported. The original archive and dependency tarballs were extracted into fresh temporary directories. commands.log records extraction, Node version and every executed command with raw output. baseline-recheck.json and extra-baseline-recheck.json are plain arrays. reproduce.sh runs the same targets from any working directory. identity-recheck.json verifies bundle, archive, frozen files, suite and copied probes.

No goal refinement is justified: all tested required behavior passes. Clear ignored requirements would remain implementation failures; none was observed. Frozen sources, artifacts, input bundle, stable suite and engine were left unchanged. Independent evaluation uses instruction-only separation on a shared filesystem.
