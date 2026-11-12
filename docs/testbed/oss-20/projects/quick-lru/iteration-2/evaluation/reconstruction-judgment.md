# Reconstruction judgment: quick-lru (iteration 2)

PASS on executed scoped cases. No functional non-pass or baseline defect observed.

## Functional evidence

Stable: 11 passed. Repeated extras and new cases are separately mapped in extra-cases.json. Independently extracted frozen original passes the same probes, including pinned local dependencies. This is demonstrated coverage, not proof over every schedule.

| Case | Goal / entry | Previous | Current | Movement |
| --- | --- | --- | --- | --- |
| C01 | quick-lru-validate/validate | pass | pass | unchanged |
| C02 | quick-lru-values/values | pass | pass | unchanged |
| C03 | quick-lru-delete/delete | pass | pass | unchanged |
| C04 | quick-lru-update/update | pass | pass | unchanged |
| C05 | quick-lru-pressure/pressure | pass | pass | unchanged |
| C06 | quick-lru-expiry/expiry | pass | pass | unchanged |
| C07 | quick-lru-ttl/ttl | pass | pass | unchanged |
| C08 | quick-lru-iteration/iteration | pass | pass | unchanged |
| C09 | quick-lru-resize/resize | pass | pass | unchanged |
| C10 | quick-lru-evict/evict | pass | pass | unchanged |
| C11 | quick-lru-values/values | pass | pass | unchanged |
| E01 | quick-lru-values/values | pass | pass | unchanged |
| E02 | quick-lru-expiry/expiry | pass | pass | unchanged |
| E03 | quick-lru-resize/resize | pass | pass | unchanged |

## Quality judgment (separate)

Private Map storage and lazy expiry are compact and maintain key/value identities (frozen/index.js:2–10). Immediate strict eviction is a valid design within the permitted capacity target; the excluded generational timing is not required.

Inspection judgment only; no pinned judge model or numerical rubric was run. Passing functional probes does not establish production readiness.

## Method, classification and reproduction

plan.md was written from the bundle and acceptance cases before opening frozen source or builder reports. stable-probes.mjs is an exact evaluator/probes.mjs copy; independent-probes.mjs is an exact iteration-1 copy. Candidate tests were not imported. The original archive and dependency tarballs were extracted into fresh temporary directories. commands.log records extraction, Node version and every executed command with raw output. baseline-recheck.json and extra-baseline-recheck.json are plain arrays. reproduce.sh runs the same targets from any working directory. identity-recheck.json verifies bundle, archive, frozen files, suite and copied probes.

No goal refinement is justified: all tested required behavior passes. Clear ignored requirements would remain implementation failures; none was observed. Frozen sources, artifacts, input bundle, stable suite and engine were left unchanged. Independent evaluation uses instruction-only separation on a shared filesystem.
