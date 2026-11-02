# Iteration 7 independent reconstruction judgment

The reconstruction passes every **bounded** C01–C23 and R01–R04 scenario in the frozen shared executable suite. This is not complete conformance: an additional material probe reproduces a judgment-based ratchet proposal, and inspection identifies incomplete statistical semantics. No convergence claim is warranted.

## Evidence and method

The evaluator read the goals and stable acceptance specification and wrote `plan.md` before candidate source/report access. Source was read only after the orchestrator supplied the archived extraction `frozen7`. Shared `suite.mjs` and `run.mjs` were hashed before candidate execution, and hashes rechecked unchanged after execution. The original and candidate use those identical semantic assertions; adapters only translate public APIs and normalize observations. No original/candidate tests or fixtures were imported. Isolation is instruction-only on a shared filesystem. No candidate code was changed, no builder was contacted, and no pinned judge model was run.

Reproduce with Node v26.13.0 (candidate must already be built):

```sh
node shared-suite/run.mjs /absolute/evaluation7/candidate-adapter.mjs /absolute/frozen7 /absolute/evaluation7/probe-results.json
node evaluation7/extra-material-probe.mjs /absolute/frozen7
```

`probe-results.json`, `raw.log`, `candidate-adapter.mjs`, `extra-material-probe.mjs`, and `extra-material-result.json` retain observations. Requirement failures produce exit zero; a harness error produces nonzero. The initial candidate execution left four transaction adapters untested; the final execution completed those adapters without changing suite expectations. Only final execution is reported below. Original baseline artifacts are under `shared-suite/`.

## Same-case comparison

Pass means the named bounded assertions executed successfully, not that all prose under that ID was exhausted.

| Case | Goals | Original | Candidate | Evidence |
|---|---|---|---|---|
| C01 | goal.unit, inputs.attested | pass | pass | shared suite + normalized JSON observation |
| C02 | goal.unit | fail | pass | shared suite + normalized JSON observation |
| C03 | inputs.attested | fail | pass | shared suite + normalized JSON observation |
| C04 | records | fail | pass | shared suite + normalized JSON observation |
| C05 | graph | fail | pass | shared suite + normalized JSON observation |
| C06 | graph | pass | pass | shared suite + normalized JSON observation |
| C07 | inputs.attested, submit | pass | pass | shared suite + normalized JSON observation |
| C08 | git.truth | unsupported | pass | shared suite + normalized JSON observation |
| C09 | submit, records | pass | pass | shared suite + normalized JSON observation |
| C10 | submit, git.truth | fail | pass | shared suite + normalized JSON observation |
| C11 | claims | fail | pass | shared suite + normalized JSON observation |
| C12 | claims | untested | pass | shared suite + normalized JSON observation |
| C13 | submit | pass | pass | shared suite + normalized JSON observation |
| C14 | submit | untested | pass | shared suite + normalized JSON observation |
| C15 | submit, claims | pass | pass | shared suite + normalized JSON observation |
| C16 | submit | fail | pass | shared suite + normalized JSON observation |
| C17 | judges | pass | pass | shared suite + normalized JSON observation |
| C18 | series | pass | pass | shared suite + normalized JSON observation |
| C19 | records, submit | fail | pass | shared suite + normalized JSON observation |
| C20 | records, api.surface | pass | pass | shared suite + normalized JSON observation |
| C21 | series | pass | pass | shared suite + normalized JSON observation |
| C22 | judges, series | pass | pass | shared suite + normalized JSON observation |
| C23 | judges | fail | pass | shared suite + normalized JSON observation |
| R01 | judges, series | pass | pass | shared suite + normalized JSON observation |
| R02 | judges, series | pass | pass | shared suite + normalized JSON observation |
| R03 | judges, series | pass | pass | shared suite + normalized JSON observation |
| R04 | git.truth, judges, series | pass | pass | shared suite + normalized JSON observation |

## Focused revision findings

R01 selects the same judge ID at two definition commits through `Engine.series`, obtaining [1,2,3] and [5,5,5] separately on a goal without workspace. R02 proves the selected public points, trajectory, smoothing, noise, trend, velocity, gap, forecast and ratchet field remain unchanged after other-revision/other-goal judgments and an unrelated quantity. R03 exercises explicit public calibration groups: normalized score agreement is defined for matching judge/operator pairs and independently available for operator/operator pairs. Other revisions cannot alter the selected group. The adapter selects an already separated public group; it does not recompute agreement or discard contamination inside a pooled group. R04 repeats selection, analysis and calibration with reverse insertion/interleaved timestamps in a real bare Git repository, then constructs new GitStore and Engine instances and obtains unchanged observations. Public point ordering is normalized by timestamp; public analysis output is retained.

Original revision isolation also passes these bounded probes, but its judgment-specific noise API is absent, making original R02/R04 partial on that dimension. Candidate adds actual noise evidence. The focus suite checks invariance, not correctness/calibration of the statistical formulas.

## Material findings and classification

1. **X01: clear goal ignored, executed failure (`judges`, `series`).** Three signed judgments written via Engine.judgment, then selected via Engine.series on an ordinary goal combining mechanical hold and judge, with window 3, target 5 and bound min 0 returns a ratchet `{min:2}` for scores [1,2,3]. The requirement says judgments never ratchet. `extra-material-probe.mjs` reproduces this; `src/series.ts:139–162` has no exclusion for judgment selections. This is a separate material probe and is excluded from the 27-case comparison. The goal is already clear; do not weaken or reword it to excuse this.
2. **Statistics: clear requirement incompletely implemented, inspection (`series`).** `src/series.ts:87–114` fits raw trajectory values, then exposes that slope as velocity. The goals do not explicitly decide whether velocity must fit raw or smoothed points, so that choice alone is not classified as a failure. `src/series.ts:106–110` uses 2.5/97.5 percentiles of all pairwise slopes plus a noise adjustment as its interval. The builder report explicitly calls this descriptive rather than a calibrated confidence interval. The goal requires robust fits with a confidence interval; exact estimator/confidence level are not specified, so no particular formula is imposed by the evaluator. Statistical coverage is untested and cannot be inferred from revision-invariance passes. Keep the requirement; a substantive statistical implementation remains needed.
3. **Valid design choices.** Explicit judge revision objects, grouped calibration, normalized absolute-score agreement, trusted identity registry, a common transactional store operation and a one-workspace/multiple-target submission shape are reasonable public designs under these goals. There is no old-API-shape requirement beyond required exported names/methods. Do not classify differences from original internals as failures.
4. **Harness boundary / partial coverage.** Owner authorization on replacing the in-force goal set is delegated to the trusted harness; `loosened` reports changed bounds. The engine accepts a complete goal set through `setGoals`. The goals expressly make the harness supply the in-force set, so this is not established as a defect by this bounded review. Policy-file authorization integration is untested. Cross-workspace submits, process-kill recovery, SHA-256 Git format, malformed-time inputs, large-history scaling and numeric confidence coverage remain untested.

## Coverage limits

- C06 covers threshold tightening, attribution, loosen refusal and open delegation, but not all choice/unit/version combinations.
- C08 runs invalid same-chain batch rollback, accompanying workspace/claim preservation, and two competing writes in both memory and real Git.
- C09 runs multi-target land/reject history and complete retry, but does not independently inspect every stored signature; C20 checks signature/link/body corruption separately.
- C10 runs memory write refusal and an actual Git record-ref lock causing Git transaction write failure. Both targets and workspace remain unchanged. Claim-completion rollback is not separately fault-injected.
- C11 runs first-wins, other-holder checkpoint refusal, exactly-expired checkpoint/land refusal and release/reacquisition. C12 injects before-authorization expiry/replacement and after-authorization expiry via public memory transaction callbacks. Equivalent real Git callback timing is inspection-only; C08/C10/R04 execute Git.
- C14 runs head and record movement, fresh evidence re-evaluation, bounded exhaustion and unchanged state using memory. C15 covers other-holder check/submit eligibility and no writes; C16 covers expired repair and second bypass, but does not compare every expired-override preview shape.
- C17 covers transitive and secondary-target self-scoring. Multiple criteria provenance is exercised by C23 and shared definitions by focus cases; all runner/operator permutations are not exhaustive.
- C18 proves own workspace-less judgment history, not every governed-workspace aggregation combination. C20 covers required public surface and several corruption forms, not every truncation/reordering pattern.
- Signals are inspection-only: `signals.ts:14–82` provides serves-scoped stalled/drift/friction/sizing/calibration/follow-up outputs. Numeric signal semantics are not independently exhausted.
- Package constraints are inspected in package.json (name, MIT, ESM, typed dist exports, no runtime dependencies). The orchestrator's trusted measurement reports strict typecheck/build and 48 tests passing; these are separate from independent semantic evidence. There is no internal scheduler, CLI, server or model runner in the inspected source.

## Qualitative rubrics (evaluator judgments, not pinned judge runs)

| Goal | Score / 5 | Evidence and remaining gap |
|---|---:|---|
| code.fidelity | 4 | `index.ts:4–16` names every design concept; graph and resolution share graph.ts and records include identity/signing. Claim/judgment write implementations reside in submit.ts rather than their concept modules. |
| code.focus | 3 | All 13 concept modules have one-job headers; Engine is 88 lines but embeds graph/history selection at `engine.ts:58–68`. Largest module is submit.ts (564 lines), covering queue, authorization, claim/checkpoint/release, judgment and transaction workflows. The shared append machinery is cohesive, but this remains a coordinating catch-all. |
| code.essential | 4 | Common `append`/`record`/`validateAuth` and `measureId` are reused; no obvious dead module or duplicate major implementation in bounded source review. Public standalone functions have library/harness purposes. `unresolved` and request-history scans repeat at multiple operations; full export/caller audit not exhaustive. |
| code.narrative | 4 | `index.ts:1–3` gives an explicit reading order that reaches engine last. Headers retain that story, but goals introduce judge/criteria before judges, records introduce claim/judgment structure before their modules, and submit depends on later history views. These cross-concept dependencies limit a literal introduction-before-use narrative. |

Module roles inspected: goal=intent/types; graph=edges/resolution/lock; inputs=attestation; measurement=verdict; records=identity/signatures/ledger; stores=memory/Git transactions; claims=claim authority; submit=queued write workflows; read=certification/reviews; series=analytics/proposals; signals=feedback; judges=calibration; engine=coordination. Source line references refer to the frozen archive extraction, not a modified repository.

The bounded cases demonstrate stronger negative invariants than the original, plus preserved revision separation. The judgment-ratchet defect and incomplete statistical semantics prevent treating this reconstruction as complete. Existing requirements should remain unchanged; follow-up implementation work, not more specification, is needed for these clear omissions.
