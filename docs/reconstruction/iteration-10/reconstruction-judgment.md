# Independent reconstruction judgment — iteration 10

Candidate source archive SHA-256: `503791a97be7ad4e24233433c7d93e61b2e018bbf74b56d780047b81591b810e`. Independently extracted at `/private/tmp/agrestic-evaluator-10-candidate`; source untouched. Build output generated with generic local TypeScript dependencies. Evaluation plan and input hash were written before candidate inspection. No builder contact or coaching occurred.

## Judgment

**Not converged.** All 27 stable case IDs pass their executed bounded scenarios, but two additional public-API probes reproduce clear requirement failures: a single-date forecast encoded as equal endpoints and drift suppressed by a statement-only serving goal. A third probe observes judgment-driven ratchet proposals, which violates historical X01 but is ambiguous in the current frozen bundle. Mechanical measurement reports all 16 holds/105 tests passing; that does not establish these missing behaviors. Candidate implements target-only recording/stalled rollup that the original baseline lacked.

## Stable semantic acceptance

The stable `replay-7-9/shared-suite/suite.mjs` inputs and assertions were not edited. API differences are translated in `candidate-adapter.mjs` and `candidate-compat.mjs`; native race probes are in `candidate-races.mjs`. Revision series come directly from public `Engine.series` with `{judge:{id,revision}}`; the adapter never filters returned points. Git revision history is reopened using a new public store and engine. Different method/field names are accepted design choices, not failures.

| Case | Status | Coverage or limitation |
|---|---|---|
| C01 | pass | Bounded scenario only; see broadInputs and adapter. |
| C02 | pass | Bounded scenario only; see broadInputs and adapter. |
| C03 | pass | Bounded scenario only; see broadInputs and adapter. |
| C04 | pass | Bounded scenario only; see broadInputs and adapter. |
| C05 | pass | Bounded scenario only; see broadInputs and adapter. |
| C06 | pass | Threshold/open delegation executed; unit/version identity separation not separately probed. |
| C07 | pass | Bounded scenario only; see broadInputs and adapter. |
| C08 | pass | Both stores duplicate-chain rejection and CAS competitors; mixed claim/head invalid-batch rollback not exhaustive. |
| C09 | pass | Bounded scenario only; see broadInputs and adapter. |
| C10 | pass | Memory record-write failure only; actual Git transaction failure and claim rollback untested. |
| C11 | pass | Bounded scenario only; see broadInputs and adapter. |
| C12 | pass | Expiry before/after authorization and replacement before commit; rejected audit record is intentional; failed write leaves heads/claims unchanged. |
| C13 | pass | Bounded scenario only; see broadInputs and adapter. |
| C14 | pass | Actual head/record movement and forced CAS exhaustion; re-evaluation of candidate proven; changed-evidence measurement callbacks not separately instrumented. |
| C15 | pass | Other-holder check/submit parity only; expired freeze preview not separately executed. |
| C16 | pass | Bounded scenario only; see broadInputs and adapter. |
| C17 | pass | Lander self-scoring rejection transitive and secondary target; other judge identity boundaries bounded by focus tests. |
| C18 | pass | Own workspace-less judgment history; governed workspace aggregation not independently executed. |
| C19 | pass | Bounded scenario only; see broadInputs and adapter. |
| C20 | pass | Link/body/signature corruption and required named surface; full truncation/reordering space not exhausted. |
| C21 | pass | Mechanical selector with unrelated judgment and measure; revision selection also R01. |
| C22 | pass | Same subject pairs, agreeing operators and differing judge, other goals excluded. |
| C23 | pass | Stored judgment retains old evaluated criteria or immutable revision after reload. |
| R01 | pass | Exact revision selection via public goal-series API, workspace-less goal. |
| R02 | pass | Points and public derived fields invariant; absent analysis capabilities listed in view.unavailable. |
| R03 | pass | Judge/operator vs operator/operator distinction, fixed goal and subject matching. |
| R04 | pass | Real Git reopen, reverse insertion, interleaved timestamps and unrelated measure. |

C12/C14 were untested in the original baseline but executed in the candidate. Do not interpret the resulting count change as a product improvement. The original stable baseline's 25 executed cases pass after API normalization. `original-raw.log` and `raw.log` preserve initial adapter errors as well as final successful runs; those errors are harness development, not product failures.

## Separate additional cases

| Case | Candidate | Original | Observable evidence |
|---|---|---|---|
| X01 | ambiguous (historical assertion fails) | bounded pass | Signed judgment-selected public series returns mechanical proposal `{min:3}`. |
| X10 | pass | FAIL | Target-only values recorded on land/observe; missing target evidence does not gate; public series includes land value. |
| X11 | pass | FAIL | Repeated below-target values stall and roll up through an intermediate goal. Closing the gap afterward is not separately exercised. |
| X12 | pass | pass | Overdue expectation/follow-up appears; observe clears it and restores future goal review. |
| X13 | pass | pass | Two lands including override, one rejection, rate 1/3, one hold block and 24-hour open override age. |
| X14 | pass | pass | Falling signed scores with passing serving hold drift; parent rollup includes it; failing observe clears drift. |
| X15 | pass | pass | Estimate versus 2-hour land and expired unfinished claim. |
| X16 | pass | pass | Invalid owner/ref/review/acceptance/target-kind refused; team/role owner accepted. Exhaustive validation combinations not tested. |
| X18 | FAIL | not rerun | Public forecast endpoints both `2026-02-05T00:00:00.000Z`. Discovered from R01 output, then isolated. |
| X19 | FAIL | pass | Add a statement-only goal serving the judged goal alongside a passing hold: drift disappears. |

X18/X19 are additional discoveries, not part of the stable suite or retrospective requirements. Full raw results and sequences live in `candidate-extra.mjs`, `extra-probe-results.json` and `extra-raw.log`. Original additional results and baseline defect analysis are separate.

## Reproduced divergence classification

**X01 — current-bundle ambiguity / specification omission.** The historical evaluator-only X01 expectation prohibits judgment series from proposing mechanical ratchets. Its assertion fails: define a judged workspace with mechanical min 1, target 5 and declared noise 0; record three independent signed scores 3 at weekly times; call public `Engine.series('main', {judge:{id:'reviewer',revision:'revision'},window:3})`. It returns `{proposal:{min:3}}` despite no mechanical measurement history. Frozen `src/engine.ts:65` merges mechanical defaults into selected judgment analysis; `src/series.ts:93` applies proposals without excluding `options.judge`. However, CURRENT `judges.statement` only says judgments “guide and never gate”; proposals change nothing until a person lands them, and no current acceptance entry explicitly says judgments never ratchet. The historical assertion is retained as evidence, but **this is not a clear-current-goal implementation failure**. If the intended product excludes these proposals, clarify that in a later goals bundle. Do not silently turn evaluator-only history into builder requirements.

**X18 — clear requirement ignored.** `series.acceptance.trends` says forecasts are ranges or nothing and “a single-date ETA is never shown.” Three signed weekly scores 1,2,3, target 5, selected through public `Engine.series`, yield interval `[1,1]` and forecast with the same timestamp twice. A two-element array whose endpoints are identical still communicates one date. Frozen `src/series.ts:83` checks positive rates but never checks nonzero range width; line 86 constructs equal endpoints. Stable R01/R02 correctly pass revision isolation while this separate forecast requirement fails.

**X19 — clear requirement ignored.** `signals.acceptance.drift` requires falling judge scores while every **hold** serving the aspire-goal passes. Define judged `quality`, `main` with a passing mechanical hold serving quality, and `middle` as a statement-only goal also serving quality, without records. Land passing main value 2 and add five independent decreasing quality scores 5→1. Public `signals('quality').drifting` is false; remove the statement-only goal and the otherwise equivalent X14 case drifts. Frozen `src/signals.ts:32` requires a latest measurement record from every descendant, including goals with no hold. X19 also passes on the original baseline. No interpretation of transitive hold scope is needed for this direct-serving reproduction.

**X10/X11 original baseline defects, candidate valid behavior.** Original records only resolved holds, omitting target-only quantities; candidate records them without gating and exposes stalled rollup. See `original-judgment.md`; keep the intended goals unchanged.

## Limits and reproduction

No claim of exhaustive equivalence or statistical calibration. Real Git revision storage, reopening, signature history, duplicate-chain refusal and writer competition were independently executed. An actual operating-system Git ref-write failure during a multi-target submit remains untested here. Long-running operational phase goals, arbitrary correlated time-series confidence coverage, all claim/store interleavings and all graph combinations are outside this bounded run.

The parent's `reproduce.sh` rebuilds fresh archive extractions. Direct candidate commands:

```sh
node ../replay-7-9/shared-suite/run.mjs ./candidate-adapter.mjs /path/to/built/candidate ./probe-results.json
node ./candidate-extra.mjs /path/to/built/candidate ./extra-probe-results.json
```

Quality rubric scores are in `quality-rubrics.md`. They are evaluator judgments, not executions of the goals' pinned judge model. No goals or frozen candidate source were modified.
