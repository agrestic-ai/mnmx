# Iteration 4 independent evaluation

Frozen candidate: `/private/tmp/agrestic-replay-456.ocWVeY/reconstruction4`. Evaluator plan predates candidate inspection. No prior reconstructions/reports, candidate tests/fixtures, or builder conversation were consulted. No candidate files were changed. This is a bounded independent evaluation, not exhaustive conformance. Build/typecheck/author-suite measurement is owned by the parent and not duplicated here.

Run with Node 26.13.0:

```sh
node independent-probes.mjs /path/to/built/reconstruction /path/to/evaluation-output
```

The runner writes `probe-results.json`, records requirement failures without a failing process exit, and uses only public exports plus store-interface fault injection. `case-results.json` maps C01–C20 and explicitly separates executed assertions from untested portions. The 25 probe groups are not a completeness percentage or cross-iteration improvement metric.

## Material findings

| ID | Classification | Evidence and effect |
| --- | --- | --- |
| X01 | Clear goal ignored: implementation failure | `signals.ts:7` constructs calibration subjects with `${r.goal}:${r.head}:${r.data.judge??'operator'}`. `judges.ts:7` compares only equal subjects. An independent judge and operator who score the same goal/head therefore never meet; executable probe observes `undefined` calibration. `judges` and `series` require agreement between judges and operators. The probe requires evidence to exist, not a particular calibration metric. |
| X02 | Clear goal ignored: implementation failure | `series.ts:4` applies the optional measure key only to mechanical results, while inserting every judgment unconditionally. A selected artifact series expected to contain quantity 10 also contains unrelated judgment score 4; its smoothing/noise mix incompatible quantities. `series` requires series per measure/version and judgments keyed by judge. |

Keep those requirements unchanged. These failures need implementation work, not additional descriptions of the same contract.

The initial C17 prototype assumed that the lock would change when criteria changed. That assertion was withdrawn: goals do not require a specific historical criterion-revision representation. The final probe checks goal/head/judge-definition identity and transitive secondary-target self-scoring. Historic criteria provenance is an open clarification opportunity, not a demonstrated implementation failure. Criteria/scale execution itself belongs partly to the external evaluator harness; this bounded review does not claim to have executed a pinned judge.

## Demonstrated behavior and limits

C01–C07 exercise ordinary combined facets, unknown evidence, designated verified approval, agent accountability, graph cycles, basic tightening/delegation/identity, and corrupted or self-attested evidence. C06 does not exhaust diamond graphs, choice delegation, owner-authorized loosening or lockfile adoption.

C08 exercises both stores rejecting same-chain forks and allowing only one same-tip winner. C09 exercises both signed target chains, union gating and complete idempotent success/rejection in memory. C10 adds memory head/claim compare rollback and a real Git locked workspace write failure: both target records, workspace and claim are unchanged after bounded retry exhaustion. It does not exhaust every placement of physical I/O failure.

C11 covers first-wins, holder-only checkpoint, exact expiry and release/reacquire in memory. C12 uses actual Git `prepare` ref locks, checks that all relevant workspace/record/claim lockfiles exist, and attempts a competing claim deletion while locks are held (Git refuses). Expiry introduced before the authorization callback rejects without changing refs; expiry introduced immediately after successful authorization allows commit and claim completion. This conforms to the user's selected authorization-time contract. Memory's equivalent transaction authorization path was inspected (`stores.ts:19`), but its before/after clock timing was not separately injected.

C13 demonstrates stale memory-base merging, unknown stale evidence, fresh evidence landing and recorded conflict. Git merge-tree behavior was inspected (`stores.ts:29`) but not independently executed. C14 independently injects head movement (old evidence becomes unknown on retry), record movement (new tip is preserved), and repeated conflict (four attempts, explicit retryable failure, no mutation). C15/C16 demonstrate persisted no-write previews, normal and expired-claim parity, expired-override freeze parity, refusal of a repeated bypass, and passing repair.

C17 independently demonstrates secondary-target/transitive self-scoring refusal and stored judge definition/head/goal identity; shared-judge cross-goal scale evaluation remains untested. C18 shows the workspace-less goal's own judgment plus governed quantity. C19 shows stale certification after tightening, unchanged-head recertification and expected-outcome next review. C20 demonstrates signature/link corruption detection and required callable exports.

## Remaining requirement inspection

- Package is named correctly, ESM, MIT, typed dist exports, and has no runtime dependencies (`package.json`); strict build/declaration settings are present. No CLI/server/agent scheduler exists in the inspected source. Actual build and npm tests are parent measurement evidence.
- Lifecycle/review types and live-review validation exist (`goal.ts:2,6–10`); read exposes timed due reviews (`read.ts:4–5`). Team/role decision-process ownership is represented only as an opaque owner string; meaningful policy enforcement was not tested.
- Resolution exposes loosening detection (`graph.ts:28`) but `Engine.setGoals` simply replaces the graph (`engine.ts:17`); an authenticated owner-approval workflow is not evident. Since harness adoption of landed goal files is part of the contract, exact responsibility needs clarification before labeling this a missing internal API.
- Trajectory uses median pair slopes and a min/max slope interval, forecast ranges, same-head spread, and a proposal-only ratchet (`series.ts:7–8`). Statistical confidence calibration, minimization direction in the public goal series, noise-band reactions, and ratchet acceptance were not independently validated.
- Signals expose stalled/drift/friction/sizing/calibration/follow-up fields (`signals.ts:7`). Inspection finds sizing matches the first later land by goal, not the completed claim token/scope; multiple simultaneous scopes could therefore be misattributed. This is an inspection finding, not an executed failure. Calibration's concrete failure is X01 above.

## Quality rubric judgments

These are this evaluator's source-review judgments, not outputs of the pinned model.

| Rubric | Score | Deciding evidence |
| --- | --- | --- |
| code.narrative | 4/5 | `index.ts:1–16` explicitly orders all design concepts; headers sustain that order. Later-stage `Context` from submit is used by read/series/signals/judges, appropriately introduced earlier. Two forward references interrupt the story: goal introduces `Judge` immediately (`goal.ts:3`), while claims imports its `Claim` data type from stores (`claims.ts:4–7`, `stores.ts:5`). The end remains understandable. |
| code.essential | 4/5 | Core helpers generally have production callers. The canonical lock-rule serialization repeats in `graph.ts:25,27`; `makeRecord` centralizes append-body assembly for engine actions but submit separately assembles bodies (`engine.ts:19`, `submit.ts:20,24`) because it retains a snapshot tip. No clear dead subsystem. Free-text protocol parsing at `stores.ts:37` is required Git protocol handling, not reconstructed business decisions. |
| code.focus | 3/5 | Module headers name focused jobs. The coordinator nevertheless implements claim/checkpoint/release/observe/judgment orchestration and record assembly inline (`engine.ts:19–24`); claim policy and observation measurement could live in their named modules. `stores.ts` is the largest physical module (39 densely packed lines); it contains memory and Git persistence and remains one conceptual job, but the large compressed transaction functions impede reading. |
| code.fidelity | 5/5 | `index.ts:4–16` maps directly to goal, graph, inputs, measurement, records, stores, claims, submit, read, series, signals, judges and engine. Both store implementations live in the store concept module. No unrelated source module is present. |

Module jobs: goal defines facets/lifecycle; graph resolves obligations; inputs verifies identities/evidence; measurement computes verdicts; records signs/verifies history; stores persists atomic state; claims checks claim authority; submit previews/queues/lands; read presents certification/review; series derives trends/proposals; signals derives feedback; judges validates independent judgments and agreement; engine coordinates harness calls. The misplaced substantive functions are engine.claim/checkpoint/release (claims) and engine.observe's measurement work (submit/observation path); no additional misplaced function was established in this bounded review.

Export/caller audit: goal helpers feed graph/measurement; graph canonical/hash feed inputs/records/stores/submit/claims and resolve feeds engine/read/submit; signature/verified/authenticate feed records/measurement/engine/submit; measure feeds engine/submit; record feeds submit; store classes and signer/attest/verifyChain are intentional harness exports; claim helpers feed engine/submit; unresolved feeds read/signals; check/submit/Queue/makeRecord feed engine; read/series/signals feed engine; trajectory feeds series/ratchet; validateJudgment feeds engine and agreement feeds signals. lockfile, loosened, ratchet and judge agent are intentional harness-facing utilities without internal callers, not automatically dead code. Exported interfaces/types support these boundaries. No test-only module was counted in these scores.
