# Coverage by goal — iteration 12

This map describes bounded independent evidence, not a completeness percentage. Candidate and original pass all 27 stable cases; candidate passes all 14 extras, original fails X10/X11. Repeated and fresh archive reproduction agree. Mechanical harness results belong to measurement.json/baseline.json; test tags prove only named passing-test coverage until the assertions are inspected. The stable suite and extras preserve case identities across cycles.

| Goal | Independent evidence | Acceptance-entry limitations |
|---|---|---|
| goal.unit | C01/C02/C06, X10/X16/X21 | Owner classes, facets, threshold provenance, judgment namespace refusal, ID/date/entry validation and target quantity checked. Defaults, all lifecycle states/review variants, demonstrated-entry duplicates and compile-time facet negatives are not exhaustive. |
| graph | C05/C06/C17, X21 | Separate relation cycles, cross-kind acceptance, tightening/open authority, three distinct version/unit bounds. Missing refs, incompatible choices, full lockfile diff/loosening and transitive resolution permutations remain partial. |
| inputs.attested | C01/C03/C07/C13, X20 | Named approver, missing/corrupt/wrong candidate/self/crashing measure and retained-input rollback. Complete post-reopen verdict replay from admitted inputs is not independently executed. |
| submit | C07/C09/C10/C13–C17/C19, X12/X20 | Bounded multi-target/idempotence, merge, preview authority, override repair, expectation and atomic failure. C12/C14 now execute memory expiry/replacement and concurrent head/record movement/exhaustion on both; real Git/OS parallel versions remain untested. Multi-target actual Git failure not separately executed. |
| claims | C11/C15/X15/X20 | Acquisition, expiry, checkpoint authority, release/reacquire, completed/unfinished sizing and rollback. C12 actual memory release/reclaim at the write boundary protects the replacement; interrupted independent-run resumption and Git process races remain untested. |
| records | C04/C09/C19/C20/C23, X10/X20/X21/X23 | Trust/accountability, shape/provenance, stale certification and corrupt link/body/signature detection. Every truncation/reordering/duplicate and incremental moved-tip verification combination is not covered. |
| git.truth | C08/C10/R04/X20/X22/X23 | Real Git CAS, reopen, update-ref lock rollback, input visibility and accountability refusal. Multi-target failure, concurrent claim authorization, process crash/disk failure are not covered. |
| series | C18/C21/R01/R02/R04, X01/X10/X18/X21/X22 | Judge revisions, mechanical selector isolation, exact linear forecast, explicit version/unit selection, governed histories. X21 omitted-unit behavior is separately reported: baseline defaults pool [20,200] across units, explicit selection isolates; candidate defaults select current identity [200] via its public measureId-based selector. This is valid behavior under the cycle12 goals. This baseline hazard remains in tension with series-per-measure; omitted-unit default contract is underspecified. Broader noise/trend/ratchet boundaries are not exhaustively executed. Own observe in X22 uses public signed store append because baseline engine refuses workspace-less observe; own record retrieval is tested, not an observe-valued trajectory; the own record has no quantity result. |
| signals | X11–X15/X19 | Constant-gap stall, transitive rollup, follow-up clear, friction age/counts, claim sizing, falling-score drift and statement-only noninterference. Mixed latest override/observe states and every rollup class are not exhaustive. |
| judges | C17/C22/C23/R01–R04/X01/X18/X19 | Exact revision scope, operator-vs-judge calibration, criteria provenance, transitive/secondary-target self-scoring rejection. All invalid scales, missing revisions and alternative identity formats remain partial. No live model run. |
| api.surface/headless/deps.none/publishable/build.typecheck | Trusted harness | API enumeration, runtime deps, network imports, strict typecheck and built package entry/type declarations are mechanical scope. Published registry/install consumer and external hosting not attempted. |
| build.tests/tests.faithful | Trusted harness + separate quality rubric | Passing tagged test count is not independent proof. Faithfulness review is bounded source inspection; complete mutation testing not run. |
| code.narrative/code.essential/code.focus/code.fidelity/code.cost/code.story | Separate quality-rubrics.md | Evaluator source judgment only; no pinned judge invocation, no production performance benchmark. Candidate full-history costs are a cited inspection shortfall; all 67 tagged tests audited in quality-rubrics.md. |
| ts.package/agrestic | Harness + behavior above | Policy adoption and repository-workspace intent are compositions, not extra independent acceptance cases. |
| goal.loops/constraints/recoverable/compliance.monitored/attributed/atomic/policy.as.goals/data.over.time | Concrete child goal evidence above | Principle-level usefulness and organizational adoption need operational evidence; not inferred from unit case counts. |
| phase.observe | Untested operational pilot | No external CI pilot base/style/service policy chain, every-merge audit, missing-input merge or repository-alone sampled verdict replay. |
| phase.gate | Untested operational pilot | No branch protection/merge queue, four-week false-block rate, every-merge record, named-goal block or live break-glass/freezing rollout. |
| phase.harness | Untested operational pilot | No four-week exclusive write-path ownership, real independent interrupted-run resume, retried production hooks, rebuild or red-team pilot. |
| phase.learn | Untested operational pilot | No production ratchet acceptance or observed bound change based on pilot series. |
| phase.judge | Untested operational pilot | No four-week judge/operator agreement above pilot target. |

The candidate trusted harness still fails 10 demonstrated-entry holds with 36 missing named entry tests; detailed mechanical evidence is measurement.json. Independent probe execution does not alter its own tagged test coverage. X20/X22/X23 include real Git but do not erase the bounded backend/race limits above.

## Explicit acceptance-entry demonstration gaps

These are the trusted runner's missing tagged passing tests, not claims of absent implementation. Independent evidence above may partially demonstrate them; exact behavioral omissions in existing tags are audited separately in quality-rubrics.md.

- `goal.unit`: `facets`, `workspace`, `measure-kinds`, `measure-identity`, `verdicts`, `harness-classifies`, `typed-facets`, `binding-goal`.
- `graph`: `edges`, `policy`, `resolution`, `conflicts`.
- `submit`: `rejected`, `side-calls`, `repairs-unblocked`.
- `records`: `shape`, `states`, `audit`.
- `inputs.attested`: `approver-policy`, `unknown`.
- `claims`: `names`, `must-hold`.
- `series`: `views`, `workspace-less`.
- `signals`: `stalled`, `drift`, `sizing`, `calibration`, `rollup`.
- `judges`: `definition`, `evaluation`, `scoped`, `runner`, `operators`.
- `git.truth`: `memory-store`, `inputs-kept`.

## Additional entry-specific limits

- `records#verify-on-read`: tampering/extension validity bounded checks pass, but the explicit change-proportional total-cost condition is inspection-shortfall evidence: full-prefix comparison and full store retrieval remain.
- `inputs.attested#replay`: its tagged candidate test retrieves stored input hashes then calls check with the same request ID; it can return saved outcome without remeasurement. Independent complete verdict replay after Git reopen remains untested.
- `git.truth#one-append`: independent C08 uses valid signed duplicates and competing same-tip writes on both stores and passes; the candidate tag uses an invalidated hash and cannot establish duplicate validation alone.
- `series#trends`, `series#ratchet`, `series#noise`: frozen probes cover exact linear no-single-date behavior, no judge mechanical ratchet and revision contamination. Robust outlier distributions, every band threshold/whole-window edge and alternative declared noise policies remain partial.
- `submit#check-preview`: other-holder authority and pure preview checked; all override expiry/freeze/multi-target combinations remain partial.
- `graph#lockfile`: hash stability and loosening inspected/tagged, but external persisted lockfile adoption is not independently exercised.
- `goal.unit#typed-facets`: candidate has four meaningful compile-time negative examples; no tagged passing test is attributed by trusted demonstrated measure.

Statuses are pass for the executed bounded scenarios, fail for the trusted demonstrated-entry holds, inspection for source quality findings, ambiguous for omitted-field default API obligations in the original, and untested for operational pilots and listed missing variants. No unsupported case was needed among the 41 frozen cases.
