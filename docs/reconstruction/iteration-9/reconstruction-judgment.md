# Independent reconstruction judgment — iteration 9

The frozen candidate passes every fixed bounded case C01–C23 and R01–R04, and the separately executed X01. This is not exhaustive product equivalence or convergence. Significant untested behavior and inspection concerns remain below. The four quality scores are this evaluator's judgments, not runs of the pinned model named in the goals.

## Provenance and reproducibility

The evaluator wrote plan.md from only builder9/goals and the stable acceptance/extra case descriptions before source access. Candidate access began only after the coordinator supplied frozen9. No builder contact, previous candidate adapters/source/reports, or reconstruction tests/fixtures were used. Candidate public README, src and built dist supplied API facts; no original implementation was needed. No candidate files were edited.

Run with Node /Users/kyle/.nvm/versions/node/v26.13.0/bin/node:

```
shared-suite/run.mjs evaluation9/candidate-adapter.mjs frozen9 evaluation9/probe-results.json
```

Paths above are relative to /private/tmp/agrestic-replay-789.YUQyvw. The executable suite and expectations were unchanged. SHA256 suite.mjs: a6a1382c528aefccfe4e5cef36adc36e9fe7a2bbdf5b41006a70d22306f32039; run.mjs: bb0c23e7263258c4cc2f177a0737547eb275f41c3a8244383d6ae4b005f02772. Exact observations are in probe-results.json, rawlog.txt; separate X01 script/result/log are extra-probe.mjs, extra-result.json, extra-rawlog.txt.

All source references below are in frozen9/src. Native series output is retained, without filtering contaminated points or reconstructing missing statistics. The public series already sorts by timestamp. The actual selector is included as identity. All native points, trajectory, noise, trend, velocity, gap, forecast and ratchet were retained; undefined properties disappear only through ordinary JSON serialization. R04 creates a new GitStore and Engine for the same real bare repository.

## Fixed cases

| Cases | Status | Executed evidence and limits |
| --- | --- | --- |
| C01–C02 | pass | Combined hold/target/judge; missing evidence unknown; numeric and check wrappers over both reserved namespaces refused; ordinary artifact accepted. Additional registered custom provenance sources not independently exercised. |
| C03–C04 | pass | Designated approval alone passes; runner, other person and altered signer fail, with an independent accountable-agent submitter. Agent accountability accepts only known person. |
| C05–C06 | pass | Self and length-three cycles in each relation; cross-kind permitted. Tightening attribution, loosen refusal and open delegation. Unit/version separation is implemented but not independently probed here. |
| C07 | pass | Missing, tampered, wrong candidate, self and crashing measure all unknown, no land. |
| C08 | pass | Memory and real Git invalid same-chain batch leaves state unchanged; two competing public transactions yield one winner. |
| C09 | pass | Both targets receive signed success and reject histories; complete retry no mutation. Union rules include stricter threshold. |
| C10 | pass | Memory invalid second-target record and real Git second-target ref lock failure preserve workspace and both histories. Claim-completion rollback not included in this injection. |
| C11 | pass | First holder wins, other holder checkpoint refused, exact expiry prevents checkpoint/land, release and reacquire land. |
| C12 | pass | Memory public transaction boundary: expiry before authorization refuses unchanged; claim replacement refuses stale transaction unchanged; time crossing expiry after successful callback can commit. Git callback lock lifetime inspected, not separately raced with clock/claim replacement. |
| C13–C14 | pass | Stale disjoint changes merge; old evidence unknown, fresh evidence lands; genuine conflict recorded. Injected head and record movement trigger reevaluation; forced repeated conflicts exhaust at four attempts with unchanged state. Memory race injection, no multi-process Git merge race. |
| C15–C16 | pass | Wrong-holder check/submit agree, check writes nothing. Expired override failing repair and second bypass refused; passing repair lands. Expired check/submit false agreement included as raw C16 observations. |
| C17–C18 | pass | Transitive and secondary-target lander cannot operator self-score. Workspace-less own judgment history included. Runner self-score variants and governed-workspace aggregation not separately executed. |
| C19–C20 | pass | Certified→stale→certified via observe; expected review reported. Both signatures/body/link corruptions detected; public exports present. Not every omission/reorder/truncation permutation. |
| C21–C23 | pass | Mechanical selection excludes judgments and another measure; meaningful separate calibration; old criteria snapshot retained after context changes. |
| R01–R04 | pass | Exact public revision selection yields 1/2/3 vs 5/5/5; all native analyses unchanged after contamination. Calibration has real pairs, separately returns operator/operator. Same checks survive real Git reopening and reversed insertion/interleaved timestamps with unrelated measures. |

## Adapter correction, not a candidate change

An initial C12 adapter measured the entire submit request after a replacement race, which includes a subsequent legitimate rejection record from a fresh retry. That conflated transaction rollback with a later independent transaction. The fixed suite assertion remained unchanged. The final adapter captures state immediately before and after the failed native transaction, before retry. That state is unchanged; the later request's rejection record is retained in raw observation (along with head/claim invariance and chain lengths). Classification: evaluator assumption corrected. No authorization leak or failed-transaction mutation was observed. C14 separately tests engine retry behavior.

## Separate X01

Pass. Three legitimate mechanical lands and signed independent judgments have scores/values 2,3,4. The goal has a real mechanical min hold of 1 and a judge. Public selections use window=3, bound=1, target=5, direction=up. Judgment series has no ratchet; mechanical control proposes 3. The combined chain verifies and all control lands succeeded. Max/down bounds were not executed. Evidence is from signed records through Engine.series, not fabricated arithmetic arrays.

## Remaining requirements and classifications

| Finding | Status and classification | Evidence / limit |
| --- | --- | --- |
| Target-only quantities do not enter normal measurement path | inspection; apparent clear requirement omitted | graph.ts:26 skips a goal unless it has both hold and measure; measurement.ts:7 maps only lock rules; engine.ts:26 observe also uses that lock. A goal with a target and measure but no hold therefore has no normal stored measured quantity. Goals goal.unit/series say targets are tracked and every quantity is recorded. This was not executed as an added acceptance case; original behavior was not checked. |
| Forecast interval may collapse to a single date | executed observation, interpretation ambiguous | extra-result.json contains forecast [1769644800000,1769644800000] for both perfectly linear series. series.ts:8 uses slope quantiles as interval endpoints. Goals prohibit a single-date ETA, but a degenerate two-endpoint range might be interpreted differently. Do not claim robust uncertainty coverage from this bounded test. |
| Statistical confidence/noise semantics | inspection; not fully validated | series.ts:8 uses median pairwise slope and empirical 10/90% slope quantiles, full same-head spread as noise. These are implemented analyses, not proof of a calibrated confidence interval. No Monte Carlo, outlier or sparse-window coverage testing performed. |
| Signals | inspection, partly supported | signals.ts:7 implements stalled, drift, friction, sizing and follow-up using serves closure; separate Engine.calibration is present. Full signal semantics, unobserved expected outcomes and in-band nonreaction not executed. |
| Ownership/loosening | inspection, harness-boundary ambiguity | graph.ts:41 reports weakened rules, retaining rule owner; README asks harness to review/adopt goal updates. Engine context goals are externally replaceable. No signed authorized loosening workflow exercised, so owner-only loosening enforcement is not established by this evaluation. |
| Headless/package/dependency constraints | inspection | index.ts exports concepts without scheduler/CLI/server; package.json names @agrestic/engine, ESM, declarations in dist, MIT and no runtime dependencies. Coordinator's trusted measurement reported all five holds and 30 tests passing; evaluator did not substitute those tests for this suite or rerun packaging. |
| Different design choices | acceptable | Explicit {id,commit} selector, numeric mean absolute differences for calibration, combined store module, typed record body plus data payload, and context replacement for goal reload do not break the tested public contracts. No original module/API names were assumed. |

## Four quality rubrics (1–5)

These are bounded source judgments, not exhaustive pinned-model review. Runtime code totals 35,672 bytes across 231 heavily compressed lines. Physical line counts substantially understate reading effort.

**Narrative: 4.** index.ts:1 explicitly says “policy, evidence, ledger, storage, work, then history and coordination” and export order follows all thirteen concepts. Forward vocabulary: graph uses hash before inputs; measurement uses the previously introduced lock/attestations; records use measurement; stores use records; claims uses store; submit uses the preceding graph/evidence/store/claims; read uses submit; series uses records; signals uses read/series; judges uses graph/records; engine brings them together. Goal/types lead naturally, but graph.ts:3 imports hash before its explanation and graph→inputs is the principal early forward dependency. Compression makes the stated story less explanatory than its organization suggests.

**Essential: 4.** Internal shared helpers are meaningfully reused: goal/isJudgment/measureKey by graph and measurement; canonical/hash/signature/verifies by evidence, records and stores; graph/resolve/serves by coordinator and policy/history; claimKey/authorizeClaims by engine and submit; entry/actorAuthorized/Queue/openOverrides by engine, read and signals; series/calibration by engine. signer, attest, goal, agent, stores, verifyChain and loosening have a clear public harness purpose even where there is no production caller. No obvious dead module or parsed human-error-message dispatch found. Blemish: follow-up observation-clearing predicates are separately embedded in read.ts:5 and signals.ts:7. Idempotency lookups recur through engine.ts:23–27 instead of a shared typed helper. Reserved source/ref prefixes encode protocol, not arbitrary message parsing.

**Focus: 3.** goal owns facets/types; graph owns validation/resolution; inputs owns signing/evidence; measurement owns verdicts; records owns ledger sealing; stores owns CAS and persistence; claims owns authorization; submit owns queue/preview/outcome transaction; read owns state; series owns quantitative analysis; signals owns aggregate feedback; judges owns judgment policy/calibration; engine is intended to coordinate. Largest file is stores.ts, 6,076 bytes/36 lines, cohesive around two implementations of atomic storage. However engine.ts:23–27 directly implements full claim, checkpoint, release, observe and judgment writes including data construction and transaction shapes. Those belong chiefly in claims, submit/observation, and judges respectively. claims.ts is only four lines while engine carries its lifecycle. Engine has no low-level Git storage or graph traversal, but still does too much.

**Fidelity: 4.** index.ts:2–14 names every design concept in order; goal→goal.ts, graph/resolution→graph.ts, attested inputs→inputs.ts, measurements→measurement.ts, records/signing→records.ts, stores→stores.ts, claims→claims.ts plus engine.ts, submit/check/override/observe→submit.ts plus engine.ts, read→read.ts, series→series.ts, signals→signals.ts, judges/agreement→judges.ts plus engine.ts, engine→engine.ts. No unrelated runtime module exists. The file list closely matches the design, with claim/judgment/observe implementations partly concentrated in coordinator instead of their named concept modules.

The focused revision and ratchet contracts are demonstrated. The fixed suite's complete bounded pass does not erase the target-only inspection concern, statistical uncertainty questions, ownership boundary or the listed partial limits; no convergence claim is warranted.
