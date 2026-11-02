# Independent evaluation, iteration 6

The bounded public-API probes exercised every stable case C01–C23. Twenty-two cases passed their executed portions; C21 reproduced a required-feature failure. These counts are coverage bookkeeping, not a completeness percentage or cross-iteration improvement metric. Candidate: frozen reconstruction6; no candidate edits, builder conversation, old reports or old reconstructions were used. Isolation was by instruction on a shared filesystem. Baseline was not inspected or rerun by this evaluator.

## Material finding

**C21 — clear goal ignored (implementation failure).** `series.ts` selects judgments only by judge id; `SeriesOptions` offers no definition-revision selection, and points are flattened into one trajectory. Two independently recorded judgments of the same goal by judge `j`, definition revisions `rev1` and `rev2`, scores 1 and 5, produce a final two-point smoothed value of 3. This crosses the required judge identity boundary `(id, definition commit)`. The test reproduces the semantic mixing rather than requiring a particular field, helper or data shape. `goals/judges.ts` defines identity by judge id and definition commit; `goals/series.ts` requires per-judge histories; stable C21 explicitly requires revision isolation. Keep those requirements unchanged. Relevant candidate source: `src/series.ts` options and extraction (lines 12–44), smoothing (lines 70–79). This failure reproduced on both final runs. A goal clarification cannot substitute for implementing this already explicit requirement.

The mechanical half of C21 passed: selecting the mechanical measure yielded only value 2, excluding a different mechanical value 90 and judgment values 1 and 5. Thus this finding is narrower than general series contamination.

## Important executed evidence

- C12 used actual bare Git repositories and the public store transaction authorization callback. Inside that callback the probe observed the workspace, record and claim ref lock files; a competing `git update-ref -d` could not replace the claim. Advancing the harness clock to exact expiry **before** engine authorization rejected and preserved the complete snapshot. Advancing it immediately **after** successful engine authorization allowed the transaction to commit. This verifies the chosen authorization-time contract, including post-prepare locking, rather than merely inspecting it.
- C10 forced a real Git workspace ref write failure using a held `.lock`. A two-goal land with claim completion exhausted retries explicitly and preserved both record chains, claim and workspace head.
- C08 exercised invalid same-chain batch rejection and competing same-tip writes on memory and Git stores. C09 checked union holds, per-target signed success/rejection histories and complete idempotent replay.
- C22 produced meaningful separate calibration: independent judge/operator mean absolute difference 3 over two pairs; operator/operator difference 2 over one pair. Another goal and another head did not contaminate either result.
- C23 stored statement and criteria snapshots survived replacement of the current goal definition. C17 rejected a secondary target's transitive lander self-scoring; C18 exposed workspace-less own judgment and governed mechanical histories through explicit selectors.

## Coverage limits

`case-results.json` records each executed case and its bounded scope. Pass means the described portions passed, not all imaginable variants. C06 fixed-choice delegation/conflict was inspected but not separately executed. C10 executed Git lock failure and inspected common memory atomicity, rather than injecting every possible record/head/claim write failure. C12 protected replacement was tested by a competing deletion while locks were held; replacement immediately before prepare was not separately injected. C14 injected workspace movement and exhaustion, not a separate record-tip movement race. C17 executed operator self-scoring refusal, while runner self-scoring follows the same source check but was not separately run. C20 executed missing, reordered, duplicate and payload alteration corruption, not every signature-byte mutation. Git stale-base merging was inspected; C13's merge and conflict probes used memory. These are bounded evidence limits, not unsupported features.

Source inspection also covered the rest of the goals: lifecycle/review and hold-first read presentation; short-lived trusted keys, approver identity and accountable agent identity; lock serialization and loosening diff; headless exported harness; statistical and feedback modules; no runtime dependency imports outside Node. `series.ts` implements median smoothing, pairwise-slope robust trend and a spread interval, noise bands, forecasts and ratchet suggestions. The interval's statistical calibration was not validated; no confidence-coverage claim is made. `signals.ts` exposes stalled, drift, friction, sizing, calibration and follow-up. Open override entries retain dates but no dedicated age calculation; an exact output schema was not required, so this is accepted as a different valid representation. Rigorous signal/statistical stress testing and automatic owner authorization of harness-managed goal-file changes were not independently exercised. Package metadata/build/consumer measurements are performed by the parent trusted harness, not claimed as evaluator probe results.

## Code quality rubrics

These are evaluator judgments from reading all 15 source modules, **not** execution of the pinned code-reviewer model.

| Rubric | Score / 5 | Evidence |
| --- | --- | --- |
| Narrative | 4 | Entry point provides a clear full conceptual reading order; modules have purpose headers. Store→claim→submit→read→series sequence explains the system. Graph additionally introduces general canonicalization/hashing before that infrastructure is explained. |
| Essential | 4 | Small dependency-free codebase, common record signing and measurement reused, no obvious dead subsystem. Record construction and resolved rule serialization repeat portions of representation; shared write operations retain some similar retry bookkeeping. |
| Focus | 4 | Modules largely follow a single concept. Largest is submit at 365 lines, cohesive around the queued protocol. Engine's 203 lines include substantial claim/observation/judgment preparation beyond simple coordination, though core checks are delegated. |
| Fidelity | 4 | Goals, graph, inputs, measurement, records, stores, claims, submit, read, series, signals, judges and engine are directly findable. Separate git-store splits one design concept reasonably; claims is a very small authority helper while orchestration stays in engine. |

## Reproduction

With the frozen candidate built, run:

```sh
/Users/kyle/.nvm/versions/node/v26.13.0/bin/node independent-probes.mjs /path/to/frozen-candidate
```

The runner writes `case-results.json` beside itself and logs each stable case. Expected outcome is C21 fail, all other executed portions pass. It exits zero for semantic requirement failures; an uncaught harness failure remains distinguishable. It imports only the candidate's built public entry point, never candidate tests/fixtures. Temporary bare repositories are created beneath the system temporary directory.

No convergence claim: C21 remains a clear required-feature failure, and bounded execution does not prove complete conformance.
