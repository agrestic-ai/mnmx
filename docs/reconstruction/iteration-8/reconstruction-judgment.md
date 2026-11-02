# Iteration 8 independent reconstruction evaluation

Candidate: frozen8, independently inspected only after freeze notification. Plan was written before candidate access. No previous candidate adapters/reports or builder contact were used. Public package source APIs, not candidate tests, implement the adapter.

## Outcome and evidence

The exact shared executable reports **27 bounded passes, zero failures** for C01–C23/R01–R04. This is not complete goal conformance. Separate X01 passes. `probe-results.json` preserves normalized observations and native public series analyses; `rawlogs.txt` is the shared runner output. `extra-probe.mjs`, `extra-result.json` and `extra-rawlog.txt` preserve the signed judgment-to-public-series probe separately.

Shared suite SHA-256: `a6a1382c528aefccfe4e5cef36adc36e9fe7a2bbdf5b41006a70d22306f32039`; runner SHA-256: `bb0c23e7263258c4cc2f177a0737547eb275f41c3a8244383d6ae4b005f02772`. Neither executable nor expectations changed. Candidate imports take a root parameter and use only src/index.ts exports. Reproduce with Node 26: `node ../shared-suite/run.mjs ./candidate-adapter.mjs ../frozen8 ./probe-results.json`, then `node ./extra-probe.mjs ../frozen8 ./extra-result.json` (paths should be absolute when invoking shared runner).

R01–R04 exercise same judge/id at two definition revisions through `engine.series`. All native fields are retained: raw points, smoothing, noise, slope/interval/direction, velocity, gap, forecast and ratchet. Adding other revision and unrelated goal records does not change the selected revision. Git uses a new store and engine after reopening a real bare repository, with reverse record insertion. No adapter point filtering or recomputed analyses occur. Calibration is returned by the API as explicitly identified independent groups; the adapter selects complete public judge-revision groups and independent operator/operator groups, never recomputing a metric or filtering underlying records. Those group values remain invariant. Criteria snapshots survive a goal reload.

X01 stores legitimate signed independent judgments on a goal with mechanical min hold and target, then selects the judgment with bound, target and window supplied. Judgment scores 1,2,3 produce `ratchet:null`; the mechanical control produces `ratchet:3`. This covers the actual public path, not a helper on fabricated arrays.

C10 includes memory batch validation failure and an actual Git write refusal from an existing target ref lock. Git exhausts its bounded retries without changing either target chain, head, or named claim. C12 uses the public transaction and requireClaim APIs in both stores: exact-expiry authorization aborts with no writes; stale claim replacement fails CAS without invoking authorization; authorization before expiry permits completion after the clock crosses expiry. Git claim and record `.lock` files are observed during authorization. This establishes the store contract, not every engine race schedule. An intermediate adapter compared differently ordered object keys via JSON strings; replacing that comparison with the package canonical representation fixed the harness-only false mismatch. No candidate change was made.

The trusted fresh freeze measurement supplied by the parent reports all five mechanical holds passing: required surface, package metadata, zero runtime dependencies, strict typecheck and 35 passing candidate tests. This evaluator did not rerun those commands or infer completeness from the test count. The unchanged-source original baseline is reused: 15 pass, 9 fail, 1 unsupported, 2 untested. Those are bounded shared-case observations, not an overall quality percentage; adapter coverage differs, especially transaction cases. No earlier candidate result was consulted.

## Coverage limitations

- C01–C07 exercise numeric holds, reserved judgment namespaces, designated approval, agent accountability, edge cycles, threshold tightening and bad evidence. Ordinary approval and quantity callbacks pass. Choice delegation and independent version/unit combinations in C06 remain **untested**; their identities are visible by **inspection** in goal.ts:76–78.
- C08 executes invalid same-chain batches and two competing writers in both stores; it does not exhaust every mixed head/claim/chain batch layout.
- C09 covers two target success/reject/idempotency. C10 covers the stated failure injections, not every physical failure location. C11 tests exact-expiry authority, holder-only checkpoints and reacquisition.
- C12 is an executed public-store authorization test. Engine-specific simultaneous replacement during Git prepare is **untested**; Git prepared locks and stale-ref checks are observed, and the engine callback binding is **inspection** evidence (engine.ts:166–169, submit.ts:293–295).
- C13 executes memory stale-base merge, stale evidence, fresh evidence and conflicts. Real Git merge is supported by the trusted candidate test report, not independently replayed here.
- C14 executes concurrent head movement and bounded refusal/exhaustion. Record-only movement is **untested**. C15 checks other-holder preview agreement; expired override preview agreement remains **untested**, though C16 executes expired repair and second bypass refusal.
- C17 exercises transitive and secondary target self-scoring refusal for an operator; separate runner identity variants are **untested**.
- C18/R01–R04 cover own workspace-less judgment history and revision persistence. Governed-workspace quantity aggregation is **untested**. C20 covers body/link/signature corruption and exports, not every truncation/reordering combination.
- C21 uses signed records with the public series helper for mechanical selection; X01 separately exercises mechanical and judgment selection through the engine.

## Remaining findings classified by evidence

1. **Inspection — series signals incomplete (goal series).** `signals.ts:17–24` calls drift whenever a judgment trend declines, without checking that every serving hold passes on its latest land. `signals.ts:30–33` reports override expiry but no age. `signals.ts:38–39` pairs a claim with any later land by the actor, without checking scope or goal. `signals.ts:57` lets any later observation suppress a follow-up. These do not implement the precise required signal semantics. No additional executable signal probe was run.
2. **Inspection — stalled signal loses target information (goal series).** `engine.ts:100` passes `series(records)` into signals without target options; `series.ts:151–154` makes gap null without a target. The stalled filter requires a non-null positive gap (`signals.ts:14–16`), so this engine path cannot identify the requested open-target stall. This is outside the bounded shared cases.
3. **Inspection — potential goal pooling in governed judgment histories (goals judges, series).** `engine.ts:73–81` concatenates own and governed descendant records. `series.ts:40–93` keys judgments by judge identity but not goal. Two governed goals sharing a revision can therefore enter the same analysis when querying an ancestor. R01–R04 use an unrelated non-governed goal and do not cover this topology. Calibration separately includes goal in its public identity and pair checks.
4. **Ambiguous — statistical confidence (goal series).** The robust slope is the median of pairwise slopes; the reported interval is the 2.5/97.5 percentiles of those slopes (`series.ts:123–136`), a descriptive spread rather than a demonstrated sampling confidence interval. README calls these conservative descriptive summaries. The goals do not prescribe an estimator, but statistical confidence calibration remains unvalidated. The noise comparison also compares per-week slope to value spread (`series.ts:148–149`); its intended time normalization is unclear.
5. **Inspection / untested — authority and lifecycle (goals goal.unit, graph, headless).** Owner presence and live-goal review are validated; graph tightening and binding attribution are present. `loosenings` reports resolved changes, but engine.setGoals accepts harness configuration directly. Owner-controlled acceptance of loosenings is a harness contract here and was not independently demonstrated. No internal scheduler/server/agent runtime is present.

These inspection findings are not silently recoded as fixed-suite failures, and passing shared cases do not erase them.

## Independent quality rubric scores

These are this evaluator's source judgments, **not executions of the pinned code-reviewer model**. Scale is the supplied 1–5 rubric; evidence excludes tests. Source paths below are relative to frozen8.

| Goal | Score | Evidence and remaining gap |
| --- | --- | --- |
| code.narrative | 4/5 | index.ts:1–2 explicitly says “Read in this order: intent, obligations, evidence, verdicts, history, storage, work authorization, landing, state, feedback, judges, then coordination.” The order follows the public design through engine.ts. Early graph.ts:9 uses `hash, canonical` from records before that module is introduced; inputs.ts:3–9 similarly introduces signing/trust ahead of the history chapter. Most modules then use concepts already established. |
| code.essential | 4/5 | Core concepts have callers: resolve→submit/read/engine, measureAll→submit/observe, requireClaim→claim/checkpoint/submit, record→submit/events, series→engine/signals, calibration→engine. Public harness utilities have a reason even when unused internally. Two blemishes: submit.ts:308–309 reconstructs retry policy from `String(error).includes("Claim expired")` and `"Override already expired"`; graph.ts:134–140 and 166–170 duplicate selected measure serialization. No broad dead subsystem was found in the bounded export/caller inspection. |
| code.focus | 3/5 | Every module has a purpose header, and storage/graph/measurement/series are separate. Largest module is submit.ts (325 lines), still one landing algorithm. Engine.ts (322 lines) goes beyond coordination: `private event` at 108 assembles transactions, claim at 183 constructs claim policy, and judgment at 272 performs independence checks and builds provenance. The small claims.ts (19 lines) and judges.ts (47 lines) leave these concept-specific behaviors in engine. |
| code.fidelity | 4/5 | The file list has goal, graph, inputs, measurement, records, store, memory, git, claims, submit, read, series, signals, judges and engine. This maps all 13 rubric concepts, with store backends as explicit splits and no unrelated runtime modules. Claim/judgment write behavior is partially in engine rather than its concept module, preventing an unqualified design-table-of-contents score. |

Concept map: goal→goal.ts; graph/resolution→graph.ts; attested inputs→inputs.ts; measurement→measurement.ts; signed records→records.ts; stores→store.ts/memory.ts/git.ts; claims→claims.ts plus engine.ts; submit/check→submit.ts; state→read.ts; series→series.ts; signals→signals.ts; judges/agreement→judges.ts plus engine.ts; coordination→engine.ts. index.ts is the public reading order/barrel. No other production module exists.

## Case status ledger

| Case | Goal IDs | Executed status |
| --- | --- | --- |
| C01 | goal.unit, inputs.attested | pass (bounded; limitations above) |
| C02 | goal.unit | pass (bounded; limitations above) |
| C03 | inputs.attested | pass (bounded; limitations above) |
| C04 | records | pass (bounded; limitations above) |
| C05 | graph | pass (bounded; limitations above) |
| C06 | graph | pass (bounded; limitations above) |
| C07 | inputs.attested, submit | pass (bounded; limitations above) |
| C08 | git.truth | pass (bounded; limitations above) |
| C09 | submit, records | pass (bounded; limitations above) |
| C10 | submit, git.truth | pass (bounded; limitations above) |
| C11 | claims | pass (bounded; limitations above) |
| C12 | claims | pass (bounded; limitations above) |
| C13 | submit | pass (bounded; limitations above) |
| C14 | submit | pass (bounded; limitations above) |
| C15 | submit, claims | pass (bounded; limitations above) |
| C16 | submit | pass (bounded; limitations above) |
| C17 | judges | pass (bounded; limitations above) |
| C18 | series | pass (bounded; limitations above) |
| C19 | records, submit | pass (bounded; limitations above) |
| C20 | records, api.surface | pass (bounded; limitations above) |
| C21 | series | pass (bounded; limitations above) |
| C22 | judges, series | pass (bounded; limitations above) |
| C23 | judges | pass (bounded; limitations above) |
| R01 | judges, series | pass (bounded; limitations above) |
| R02 | judges, series | pass (bounded; limitations above) |
| R03 | judges, series | pass (bounded; limitations above) |
| R04 | git.truth, judges, series | pass (bounded; limitations above) |
| X01 (separate) | judges, series | pass |
