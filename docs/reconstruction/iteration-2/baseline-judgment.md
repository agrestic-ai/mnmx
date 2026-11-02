# Independent baseline judgment

Snapshot: `/private/tmp/agrestic-reconstruction-2.c5MQjx-evaluation/original`.

This is an independent, source-based evaluator assessment using `goals/judges/code-{narrative,essential,focus,fidelity}.md`. These are evaluator rubric scores, **not executions of the goal's pinned model**. I read the checklist, those rubrics, the package entry point, the referenced design, and production source. I did not read a historical reconstruction report or prior scores, or inspect/contact the builder. Paths and line numbers below are relative to the snapshot. Tests and test fixtures are excluded from the four quality scores. No snapshot files were edited. The later reconstruction comparison remains pending.

| Rubric | Baseline score (1–5) | Main finding |
|---|---:|---|
| Narrative | 3 | Clear domain sequence, but supporting concepts and several later dependencies interrupt it. |
| Essential | 3 | Most helpers have real uses; repeated predicates and string-recovered semantics prevent a high score. |
| Focus | 4 | Modules are focused; graph-history traversal and record persistence remain in the coordinator. |
| Fidelity | 3 | All thirteen concepts are findable, but several concepts split across files and three support modules are additional abstractions. |

## Narrative: 3/5

The entry explicitly says, “The modules unfold in the same order it does” and gives `goal → graph → resolve/lock → inputs → measure → record → store → claim → submit → read → series → signals → judge → engine` (`src/index.ts:4–6`). I followed that stated sequence rather than its first actual export, `Engine` at line 8. It does explain the domain progression. It is not a dependency-complete reading order: more than the one or two exceptions allowed by score 4 occur. Score 3 is the closest intermediate anchor: the basic story works, but is not sustained without detours. The interruptions actually begin earlier than “first half” in the rubric's shorthand.

For each module in that sequence, the first not-yet-introduced dependency/concept (or none) is:

| Module | Unprepared use / evidence |
|---|---|
| `goal.ts` | Imports `Actor` from signing at line 7, uses it for approvals at line 42 and owners at line 136. Signing is absent from the declared reading sequence. |
| `graph.ts` | None beyond goals; its header introduces the two graph directions at lines 2–9. |
| `resolve.ts` | Imports `hashOf`/`Hash` at line 11; canonical addressing is explained only in the unlisted `hash.ts:1–4`. |
| `lock.ts` | No new domain dependency beyond resolution; filesystem I/O is platform plumbing (`6–10`). |
| `inputs.ts` | Requires `Signer` and `Verify` at line 9, before signing is introduced. Header explains attestation but not the signing interface. |
| `measure.ts` | None: obligations and trusted inputs already appeared (`7–9`). |
| `record.ts` | Again relies on the unintroduced signing contract (`9`, `92–104`); header prepares co-signing as a concept. |
| `store/store.ts` | None: introduces its store contract at `23–41`. |
| `store/git.ts` | None: the implementation's Git details are explained in its header (`2–10`). |
| `store/memory.ts` | None: header prepares file states and patches (`2–5`). |
| `claim.ts` | `Context` and `hours` appear at line 13, with no preceding context module in the sequence. |
| `submit.ts` | `Queue` at line 22, another omitted module; `Context` continues the earlier detour. Header mentions a merge queue (`6`), but does not introduce its contract. |
| `read.ts` | No new domain dependency after the earlier context detour (`7–13`). |
| `series.ts` | `includesZero`, `median`, `movingMedian`, `theilSen` from the unlisted `stats.ts` at line 9. |
| `signals.ts` | Imports `agreement`/`Agreement` from `judge.ts` at line 10, although judges come next. |
| `judge.ts` | None beyond earlier concepts; its context dependency was already encountered. |
| `engine.ts` | `KeyRing` is new if one obeyed the declared sequence (`13`, `45`); the omitted context and queue now become concrete (`15–16`, `37–49`). |

The omitted modules do have intelligible local introductions: `hash.ts:1–4` (addressing), `signing.ts:1–5` (identity), `context.ts:1–3` (operation dependencies), `queue.ts:1–5` (serialization), `stats.ts:1–4` (robust statistics). Their existence is justified, but the entry point does not prepare their position. Even the export sequence places stats after series (`index.ts:57–58`) and hashing last (`61`). This score concerns reading order, not whether those helpers should exist.

## Essential: 3/5

There is no abandoned production module. Most exports are either used by other production functions or intentionally form the headless package's public API. A public API without an in-package caller is not automatically dead code; the rubric nevertheless asks that those cases be listed.

### Export caller inventory

This covers every top-level exported runtime function, constant, and class in production `src` (types have no runtime callers; `index.ts` re-exports are not calls). Classes are included because they carry public functions. “API only” means no production-src call found, not that external consumers cannot call it.

| Definition(s) | Production caller(s) / role |
|---|---|
| `goal.ts:54 measure` | `goal.ts:191`. |
| `goal.ts:62 approval` | API only. |
| `goal.ts:74 measureKey` | `resolve.ts:74`. |
| `goal.ts:90 isThreshold`, `91 isChoice` | Goal validation/formatting, resolve/merge/diff, measure evaluation; `isThreshold` also series. |
| `goal.ts:100 needsReview` | `goal.ts:217`, `read.ts:76,88`. |
| `goal.ts:119 agent` | `goal.ts:205`; goal definitions also use it. |
| `goal.ts:178 GoalError` | Goal validation and graph construction/lookup/cycle checks. |
| `goal.ts:183 goal` | `submit.ts:236` (repair creation); configured goal definitions. |
| `goal.ts:245 facets`, `254 describe` | `read.ts:50–51`. |
| `goal.ts:263 describeBound` | `goal.ts:256`. |
| `graph.ts:13 GoalGraph` | `engine.ts:42,69,88`. |
| `resolve.ts:52 ResolutionError` | `resolve.ts:97`. |
| `resolve.ts:66 resolve` | Lock construction and engine resolution/diff. |
| `resolve.ts:170 serializeObligation` | `resolve.ts:155`, `lock.ts:28`, `read.ts:54`. |
| `resolve.ts:185 loosenings` | `engine.ts:92`. |
| `lock.ts:12 LOCKFILE` | Read/write default arguments (`37,46`). |
| `lock.ts:20 lockfile`, `27 entry` | Engine facade (`engine.ts:83`); lockfile loop (`lock.ts:23`), respectively. `entry` need not itself be exported. |
| `lock.ts:32 changed`, `37 readLockfile`, `46 writeLockfile` | API only. |
| `inputs.ts:27 attest` | Public evidence-producer API; no production-src caller. |
| `inputs.ts:39 Inputs` | `submit.ts:166,268`. |
| `measure.ts:23 evaluate`, `64 evaluateAll` | evaluateAll loop (`65`); observe and submit measurement (`submit.ts:179,271`). |
| `measure.ts:69 overall` | `read.ts:72`, `submit.ts:274`. |
| `measure.ts:75 failing`, `78 explain` | Submit previews/rejections/overrides/retries; failing also signals. |
| `record.ts:87 recordHash` | Signing/verification/chain checking, both stores, engine, series and signals. |
| `record.ts:92 sign` | `engine.ts:168`. |
| `record.ts:100 verify` | `record.ts:112` in verifyChain. |
| `record.ts:108 verifyChain` | Public audit API; no production-src caller. |
| `record.ts:118 landed` | Only `submit.ts:332` (aliased `isLanded`); many copies elsewhere, below. |
| `signing.ts:21 isPerson` | accountable, breakGlass, judge validation and agreement. |
| `signing.ts:24 ed25519Signer` | Public identity setup API; no production-src caller (test fixture and reconstruction harness use it). |
| `signing.ts:34 KeyRing` | `engine.ts:45` type/runtime distinction; external construction API. |
| `signing.ts:67 accountable` | Claims, submit/observe/reject, judge. |
| `store/store.ts:44 Contention`, `49 MergeConflict` | Both stores, engine append retries, submit retry/conflict handling. |
| `store/git.ts:20 GitError` | Git adapter validation and process-error handling. |
| `store/git.ts:29 GitStore`, `store/memory.ts:18 MemoryStore` | Public adapter constructors; no production-src constructor caller. Store operations are invoked through `Context.store`/`Store`. |
| `claim.ts:34 claim`, `76 checkpoint`, `104 release` | Engine facade (`116–126`). |
| `claim.ts:132 holder` | checkpoint/release and submit claim cleanup. Claim's contention branch duplicates its lookup. |
| `submit.ts:64 check`, `80 submit`, `159 observe` | Engine facade. |
| `submit.ts:189 openOverrides` | expiredOverrides, read, signals. |
| `submit.ts:207 expiredOverrides` | frozenFor (`214`). |
| `read.ts:40 read`, `84 due` | Engine facade. |
| `read.ts:75 isDue` | read, due, signals follow-up. |
| `series.ts:28 series` | ratchet, signals quantity/drift, Engine.series. |
| `series.ts:65 directionOf` | ratchet, signals. |
| `series.ts:72 trajectory`, `86 velocity` | signals quantity/drift; ratchet also trajectory. |
| `series.ts:97 gap`, `104 forecast` | signals. |
| `series.ts:118 noiseBand`, `149 ratchet` | ratchet/signals and signals respectively. |
| `stats.ts:6 median` | movingMedian, theilSen, noiseBand. |
| `stats.ts:14 movingMedian`, `26 theilSen`, `47 includesZero` | series trajectory/velocity. |
| `signals.ts:50 signals` | Engine.signals. |
| `judge.ts:12 judgeIdentity` | `judge.ts:39` error example plus public harness API. |
| `judge.ts:32 judge` | Engine.judge. |
| `judge.ts:94 agreement` | signals calibration. |
| `engine.ts:35 Engine` | Public harness facade; no production-src constructor caller. |
| `hash.ts:11 canonical`, `28 sha256` | hashOf. |
| `hash.ts:32 hashOf` | Inputs, resolution, records, submit, memory store. |
| `hash.ts:37 short` | `submit.ts:237`; several other 12-character displays inline the logic. |
| `context.ts:31 hours` | Claim expiry and breakGlass expiry. |
| `queue.ts:7 Queue` | `engine.ts:37`, used by submit. |

No-caller public methods worth separating from dead code: `GoalGraph.serves` (`graph.ts:45`) and `governedBy` (`55`) are external graph accessors; `MemoryStore.seed` (`24`) and `files` (`33`) support setup/assertions and have only test/fixture uses in src; `KeyRing.trust` (`signing.ts:45–46`) is an unused synonym for `add`. The remaining facade methods are intentionally outward-facing. All private production helpers have a caller. `src/testing/fixture.ts` is test support, excluded from the quality score rather than treated as a dead production module.

### Duplicated/bypassed logic

* `landed` means `r.kind === "land" || r.kind === "override"` (`record.ts:118`). The same decision is written out in `read.ts:57`, as part of `read.ts:68`, `series.ts:40` (negative form), `series.ts:121` (plus observe), `signals.ts:104,125,133`, and `judge.ts:76`. This is the clearest repeated bypass of an existing helper.
* `isPerson` is `actor.startsWith("op:")` (`signing.ts:21`), but `signals.ts:139` repeats it directly. `goal.ts:120` also checks that prefix, though there it is specifically validation of a reserved judge-id namespace rather than actor classification.
* `holder` performs claimed(...).find by scope (`claim.ts:132–133`), while the failed-claim branch writes the same lookup at `claim.ts:43`.
* `short` slices 12 hash characters (`hash.ts:37–38`), but `goal.ts:258`, `inputs.ts:72`, `store/git.ts:107,109`, `store/memory.ts:95`, `judge.ts:77` inline that display logic. The repair identifier in goal.ts is a request id, so that occurrence is only analogous presentation, not necessarily a hash-helper replacement.
* KeyRing's `trust` is a simple synonym (`signing.ts:44–46`) without its own production caller; not a separate behavior.
* Check and submit correctly share `measure` (`submit.ts:67,96`); lock serialization is shared by resolution, lockfile and read. Most computation is centralized.

### Decisions encoded in strings and recovered later

* Release writes `why: "expired: ..."` (`claim.ts:121`); sizing recovers expiry via `r.why.startsWith("expired:")` (`signals.ts:126`). This directly violates the rubric's typed-data preference: rationale prose controls behavior.
* `measureKey` formats `${from}@${version}${unit}` (`goal.ts:74–76`); `series.ts:21–22,48–54` parses version and prefix back out instead of carrying structured identity in Result.
* `approval:` controls whether the accountable person's evidence is trusted (`inputs.ts:71`), even though Approval already has an explicit kind (`goal.ts:38–43`).
* `judgment:` controls refusal to gate (`resolve.ts:75–77`).
* Actor role is recovered from `op:` (`signing.ts:21`); judges are formatted as id@rev (`judge.ts:12–14`) and validated through prefix/slice parsing (`41–44`). These are deliberate identifier protocols, but still strings a type could carry.
* Memory claims encode goal/scope as a slash-delimited key (`store/memory.ts:61,73`) and recover goal membership by prefix (`69`), despite structured ClaimBody.goal already existing. Git ref path prefixes are part of the required storage protocol, not arbitrary rationale parsing.

These are several distinct blemishes, so 4 (“one or two”) is not warranted. I chose 3 over 2 because there are no dead production modules and most apparent no-caller exports have clear consumer-facing reasons.

## Focus: 4/5

Each production module has a header stating its purpose. Their jobs are:

| Module | One job | Misplaced work |
|---|---|---|
| index | Package surface and reading map (`1–6`) | None. |
| goal | Goal definitions, validation and description (`1–5`) | None; describe/facets are the goal's own presentation, outside engine. |
| graph | Goal edges and traversal (`1–9`) | None. |
| resolve | Inherited obligations and conflicts (`1–9`) | None. |
| lock | Persist/diff resolved lockfile (`1–4`) | None. |
| inputs | Attested evidence and trust filtering (`1–6`) | None. |
| measure | Turn trusted evidence into verdicts (`1–4`) | None. |
| record | Signed record shape and chain (`1–4`) | None. |
| signing | Identity-bound signatures (`1–5`) | None. |
| store/store | Conditional persistence contract (`1–5`) | None. |
| store/git | Git implementation (`1–10`) | None; subprocess plumbing belongs to adapter. |
| store/memory | In-memory equivalent (`1–5`) | None. |
| claim | Claim lifecycle (`1–6`) | None. |
| submit | Preview/land/observe protocol (`1–10`) | None; breakGlass and openOverrides are within its defined protocol. |
| read | Goal state/certification (`1–4`) | None. |
| series | History-derived quantity views (`1–4`) | None. |
| stats | Robust numerical primitives (`1–4`) | None. |
| signals | Goal-loop feedback (`1–4`) | None. |
| judge | Record judgments and measure agreement (`1–4`) | None; self-scoring traversal is tied specifically to this validation. |
| context | Dependencies supplied to operations (`1–3`) | `hours` at 31 is a minor generic time helper, but not enough to count as a separate concern needing another module. |
| queue | Serialize overlapping submissions (`1–5`) | None. |
| hash | Canonical content addressing (`1–4`) | None. |
| engine | Headless facade and operation wiring (`1–5`) | `recordsFor` and `#record`, below. |

The largest production module is `src/submit.ts`, **346 lines**. Its sections check (`64`), submit (`80`), observe (`159`), overrides (`189–245`), and shared measurement/target/reject/retry helpers (`259–346`) remain readable as one write protocol. Size alone is not a defect under this rubric.

The concrete focus exceptions are in the 180-line engine:

* `recordsFor` performs its own descendant walk: `while (stack.length) ... graph.governs(...)` (`engine.ts:144–150`, specifically 148). The traversal belongs in graph.ts; history aggregation can remain a facade/read operation.
* `#record` creates, signs, verifies, retries and appends records (`engine.ts:163–178`). The record append protocol belongs alongside record signing (record.ts, with the store boundary supplied) rather than embedded in the coordinator.

The engine otherwise delegates check/submit/read/claims/observe/judge/signals (`98–134`, `157–158`) and queue behavior lives in queue.ts. Two localized functions are a better match for score 4 than the “coordinating module does too much” anchor at 3.

## Fidelity: 3/5

The following maps the rubric's thirteen concepts in its prescribed order. This is structural fidelity, not a score for behavioral correctness.

| Design concept | Module(s) and deciding evidence |
|---|---|
| 1. Goal | `goal.ts`: header `1–5`; measure/facets/lifecycle definitions `14–175`. |
| 2. Graph and resolution/lock | `graph.ts:1–9`, `resolve.ts:1–9`, `lock.ts:1–4`: clearly mapped but split three ways. |
| 3. Attested inputs | `inputs.ts:1–6`, `11–20`. |
| 4. Measurement/verdicts | `measure.ts:1–4`, `23–75`. |
| 5. Record/signing | `record.ts:1–4`, `signing.ts:1–5`: split into shape/chain and crypto identity. |
| 6. Stores | `store/store.ts:23–41`, `store/git.ts:1–10`, `store/memory.ts:1–5`; this three-way split is explicitly requested by the design and is not penalized. |
| 7. Claims | `claim.ts:1–6`, `34–134`. |
| 8. Submit/check/break-glass/observe | `submit.ts:1–10`, `64,80,159,226`; queue extracted to `queue.ts:1–5`. |
| 9. Read/certification | `read.ts:1–4`, `15–21`, `40–93`. |
| 10. Series | `series.ts:1–4`, numerical support in `stats.ts:1–4`; split domain/statistics. |
| 11. Signals | `signals.ts:1–4`, `16–47`. |
| 12. Judges/agreement | `judge.ts:1–4`, `32`, `94`. |
| 13. Engine | `engine.ts:1–5`, `35`; operation contract extracted to `context.ts:1–3,15–28`. |

No concept is missing. Files outside the exact thirteen concept names are `hash.ts` (cross-cutting content addressing), `context.ts` (dependency container), and `stats.ts` (series implementation mathematics); `queue.ts` is named within the design's submit mechanism but not an independent top-level concept. `index.ts` is necessary package scaffolding. Signing and resolution/lock are also distinct modules within broader concepts. Thus the file list is recognizably the design, but not its exact table of contents. There are more than “one or two extra or split modules,” so the rubric's 4 anchor is too generous under a literal module-structure reading. I use 3, while recording explicitly that its “merged or missing” examples are not this package's problem: its divergence is extra decomposition.

## Baseline behavioral caveats for the later 34-item comparison

These are source-observed limitations of the original, not deductions from its tests and not penalties to the four unrelated style scores. A reconstruction should be compared fairly with the implemented original, while checklist wording should not be mistaken for proof of baseline behavior.

* **Item 6:** Cycle checking follows only governedBy (`graph.ts:27,68–84`); serves cycles are not detected.
* **Item 8:** Identity is only from/version/unit (`goal.ts:74–76`); definition function, measure kind, approval allowlist and explicit scope are not compared before merging (`resolve.ts:74,79,92`). Two distinct definitions sharing that key can collapse.
* **Item 10:** Lock serialization includes measure key and kind but not executable definition (`resolve.ts:159–181`); loosenings fails to detect removing a threshold field because tighten only detects a provided weaker bound (`135–144,194–197`). Choice changes are not generally reported as loosenings.
* **Item 15:** New Ed25519 keys are generated and actor-bound by trusted registration (`signing.ts:24–40`), but no key expiry exists in KeyRing (`35–60`). “Short-lived” is usage guidance, not enforced lifetime.
* **Item 19:** MemoryStore.append awaits recordHead before checking/pushing (`store/memory.ts:45–50`); two concurrent appends can both observe one head and both succeed. Its advertised CAS guarantee is not atomic across that await.
* **Item 20:** checkpoint verifies a claim exists, not that the caller holds it (`claim.ts:76–79`). Submit's claim release does not check holder or expiry (`submit.ts:341–345`).
* **Item 21:** Land precedes record append (`submit.ts:106,110–130`), so they are not one atomic store transaction. An error after land can leave an unrecorded head; multi-goal append can partially record. The interface has separate land/append methods (`store/store.ts:27,41`).
* **Item 22:** priorOutcome accepts any found result rather than demanding records for all goal ids (`submit.ts:329–338`), and does not reconstruct repair on an override retry. Observe writes without an explicit request-id lookup (`159–183`); central record append has none (`engine.ts:163–178`).
* **Item 24:** Measured failures and merge conflicts become rejections, but invalid targets, authorization failures, malformed overrides and exhausted contention throw (`submit.ts:81,103,139,288–298`). Rejection reasons such as merge/freeze are returned but not persisted in a typed field (`303–325`), so retries can lose them (`337`).
* **Item 26:** Repair goal is returned (`submit.ts:135–137`) but not installed in the graph or persisted as a goal. Expiry is not validated as future/valid (`235`). Freeze bypass checks a serves reference to any expired repair (`215`), not completion of each repair.
* **Item 27:** Reload separation exists (`engine.ts:63–70`), but goals are retained as mutable objects (`graph.ts:19–21,38–41`); it is a harness discipline, not a frozen snapshot enforcement boundary.
* **Item 28:** Read.nextReview comes from the static goal (`read.ts:52,61`), even though submit records a new review (`submit.ts:108,127`). Observe is not queued with submits (`159–183`).
* **Item 29:** Series accepts numeric result values without checking verdict (`series.ts:42–43`), and is ordered by supplied records rather than independently sorted; Engine.recordsFor does sort (`engine.ts:150`). Unit is not an independent series selection field.
* **Item 31:** A ratchet window of five can proceed with three points (`series.ts:152–154`), so “whole window” is partially implemented.
* **Item 33:** Self-scoring protection walks serves descendants and compares landing actor (`judge.ts:68–81`); agreement counts all operator records, including repeat judgments by one operator, rather than distinct operators (`94–123`).

These caveats establish that the original is not a perfect behavioral oracle. A later checklist should cite the reconstruction implementation and describe partial behavior explicitly rather than automatically assigning 34/34 to either tree.

## Executed independent baseline probes

On Node v26.13.0, `original-probes.mjs` imported the snapshot's public source API directly, without importing its fixtures or tests. Run:

```sh
/Users/kyle/.nvm/versions/node/v26.13.0/bin/node /private/tmp/agrestic-reconstruction-2.c5MQjx-evaluation/original-probes.mjs
```

The run exited 0 because its assertions confirmed the four hypothesized defects. This is **not** a claim that four feature tests passed. Machine-readable observations are in `original-probe-results.json`.

| Independent probe | Demonstrated outcome |
|---|---|
| Concurrent MemoryStore CAS | Two concurrent append calls with `prev: null` both fulfilled; chain length 2, both prev values null; verifyChain failed at record index 1. |
| Claim checkpoint ownership | `op:owner` acquired the live claim; `op:other` successfully wrote its checkpoint while the claim remained owned by `op:owner`. |
| nextReview after land | A land recorded review time 2026-11-01 11:00 UTC, before fixed clock 12:00 UTC. read still returned old 2026-12-01 review, due=false; due list empty. |
| Land/record atomicity | Injecting an append failure in an otherwise ordinary MemoryStore caused submit to throw after changing the workspace from `before` to `after`, with zero records. |

These experiments upgrade those four caveats from source inspection to observed behavior. They do not establish that other listed caveats have been executed. The atomicity probe exercises the general Engine/Store protocol through a fault-injected memory adapter, not an actual disk-failure simulation in GitStore.
