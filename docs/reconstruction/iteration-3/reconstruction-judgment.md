# Independent reconstruction evaluation

The reconstruction implements most of the revised feature set, especially designated approvals, verified-person agent accountability, signed per-target outcomes, and batch-chain integrity. It still has important claim-expiry, repair, preview and retry gaps. **Functional coverage: 28.5/34 (83.8%). Independent probes: 17 passed, 7 failed, 24 grouped cases.** These are evaluator judgments, not runs of the pinned code-review model.

The frozen artifact was `/private/tmp/agrestic-reconstruction-3.lvCPc8`. The supplied revised goals were normative. I read the baseline snapshot and historical checklist, but no previous evaluation reports; I did not inspect the reconstruction until freeze permission and made no edits to it. The parent separately verified 47 shipped tests, strict typechecking including supplied goals, build, and packaging. I imported the frozen built package for independent probes. No exact baseline constructor/helper names were required. The supplied measure identity is input/version/unit, with author-managed version bumps; absence of function-source hashing is not a deficit.

## Independent execution

Run with:

```sh
/Users/kyle/.nvm/versions/node/v26.13.0/bin/node /private/tmp/agrestic-reconstruction-3.lvCPc8-evaluation/independent-probes.mjs /private/tmp/agrestic-reconstruction-3.lvCPc8
```

The runner uses public package exports, deterministic identities/clock for ordinary tests, real temporary bare Git repositories, and store-interface adapters for a race. It saves `probe-results.json`, including assertion stacks. It does not modify the artifact. The Git expiry test temporarily prepends a wrapper to the test process's PATH, delays only `git update-ref`, then delegates to the real Git executable. All test repositories and wrappers are removed. This models a process/lock/scheduling delay rather than modifying store internals. The runner reports assertion failures as data and exits normally; read the JSON `failed` field.

Passed cases cover designated-person approval versus other trusted people/runners/forged payloads/wrong candidate; direct judge-only hold rejection; accountability rejection before mutation across six write paths; exact-expiry/nonholder claim restrictions and release/reacquire; both stores' invalid same-chain batches, old-tip competition and replacement/expiry guards; multi-goal signed target records, certification, complete retries including reopened Git, claim completion and rollback; independent hold union and signed record tampering; stale merge evidence/refreshed evidence/conflict recording; normal failing/passing repair; reusable judges with distinct scales and transitive secondary-target self-scoring refusal; tightened-lock observation; and a real Git write-lock failure that rolls back head/records/claim and succeeds on retry.

## Executed failures and their scope

1. **Git claim authority can expire before actual commit.** `src/stores.ts:109` revalidates before starting Git, then line 111 executes `update-ref` containing prepare and commit together. A claim expiring one second later was consumed by a head update delayed two seconds before actual Git execution. The transaction succeeded after expiry. Reference ownership CAS remains protected; the defect is the time boundary. Existing checks correctly reject already-expired or replaced claims, which the probes also confirmed. The strict revised goal says expiry ends authority and ownership/expiry are checked at the atomic landing boundary; this implementation provides a preflight check, not that guarantee.
2. **Expired repair can bypass its original failing hold again.** A person serves the returned repair goal and includes a new override of the same failing hold. `src/submit.ts:78` sets `accepted=!preview.conflict&&repairOnly`, allowing land with the original hold still failed. Without a second override, the normal repair path correctly rejects failing repairs and accepts passing ones. Revised submit says repair is checked under every hold including bypassed ones; the README also says repairs must pass all holds.
3. **Submit does not retry a moved-head CAS.** A public MemoryStore subclass simulates an independent winner between preview and transaction, updating a disjoint file through the normal transaction API. The attempted submit throws `Conflict: Compare-and-swap failed`; it does not re-read/merge/re-measure. `src/submit.ts:64-84` has one attempt. There is no partial submitted record or land; this is an unmet retry/current-head progress behavior, not corruption. Existing stale-base submissions prepared before a prior completed land do merge correctly. The queue is per Store object, so it also serializes unrelated goals and cannot coordinate distinct GitStore objects for one repository. **Specification distinction:** historical checklist item 23 explicitly requests retry when the head moves; revised submit prose requires ordered evaluation against the actual landing head but does not prescribe an internal retry loop. The returned Conflict preserves that safety invariant and permits an external harness retry. The partial score captures the historical retry capability gap, not an assertion that this conflict path lands an unchecked candidate.
4. **Preview disagrees with frozen-submit policy.** After override expiry, fresh passing evidence produces `check.pass === true`; submit rejects the identical nonrepair request. `src/submit.ts:51` computes preview from measures only, while lines 68-70 impose repair-only freeze later. This violates check-as-preview even though actual landing protection works.
5. **Judged goals without workspaces lose their series through Engine.series.** After a valid stored judgment on an aspire goal, `engine.series(aspire, 'judge:j@rev').points` is empty. `src/engine.ts:21` selects governed workspaces instead of including the goal's own chain. Direct `series(records, ...)` works; judgment storage is present. A goal's own judgments cannot be omitted merely because it has no workspace.
6. **A known judgment-score input can be wrapped as a mechanical quantity hold.** A goal references judge `j`; another hold reads input `judge:j@rev` using `value: x => x.score`. Independent trusted runner evidence with `{score:5, judge:'j@rev'}` passes and lands. `src/goal.ts:24-27` distinguishes mechanical from judged solely by callbacks; `src/measurement.ts:11` executes any quantity callback. The implementation itself uses `judge:<id>@<revision>` for judgment measurement identities (`src/judges.ts:16`), but does not explicitly reserve that string as an attestation input namespace or offer a declared provenance field. **Interpretive limit:** the probe proves absence of judgment-provenance enforcement and that such a score gates; it is not a claim that a documented typed judgment-input constructor was bypassed. The strongest unambiguous supported case—judge-only hold without a measure—is correctly rejected. Item 4 is partial rather than absent because of this distinction. Neither ordinary approval controls nor signer verification prevent the wrapper.
7. **Serves cycles are accepted.** Two goals serving each other pass graph construction. `src/graph.ts:24` terminates traversal by returning false on a visited node; only governs resolution rejects cycles (line 46). This is an explicitly retained historical checklist criterion; the revised graph prose does not separately spell out rejection of serves cycles. Do not present it as equivalent in normative certainty to the expiry/repair requirements.

## Inspection-only limitations

The statistical implementation is compact but approximate. `src/series.ts:13` computes its interval as median pairwise slope plus/minus the maximum deviation, without a confidence level or probabilistic construction. Line 19 compares velocity in value/week to a noise spread in value. The ratchet checks raw tail values instead of a complete window of smoothed values. These were inspected, not independently statistically validated.

All named signals exist. `src/signals.ts:11` reports all-pairs agreement of judge and operator scores plus operator-only agreement, which is not the requested judge-versus-operator metric. Sizing at line 9 matches goal/scope rather than specific claim identity, so a replaced claim can be associated with a later scoped land. These are inspection findings, not executed race reproductions.

Exhaustive graph combinations, every lifecycle transition, malformed dates, historical key rotation, request-ID collisions across operation kinds, concurrent multi-process stress, all override combinations, complete calibration and forecast datasets remain outside this bounded review. The 34-row `checklist.md` explicitly distinguishes independent execution from inspection. No broad claim of exhaustive correctness is made.

## Four separate code-quality rubric judgments

### Narrative: 4/5

`src/index.ts:1-3` gives the reading order: “statements become obligations; evidence becomes verdicts; signed records reach atomic stores; claims and submissions change workspaces; views expose history, trends and feedback; Engine coordinates the harness API.” Exports follow that order. The conceptual story reaches the engine; the substantive forward dependency is signals importing agreement from the later judges module (`src/signals.ts:5`). The score is not reduced for terse formatting or feature defects because this rubric concerns order only.

| Module in stated order | What it introduces; any concept used before introduction |
|---|---|
| goal | Goal, facets, measures, lifecycle, reusable judge shape. No prior project concept required. |
| graph | Edges, resolution, lock, canonical hashing. Uses already introduced goals/measures. |
| inputs | Identities, signing and candidate attestations. Uses prior canonical/hash; no unexplained project dependency. |
| measurement | Results from rules and attestations. Both prepared earlier. |
| records | Common body, accountability, signature chain. Results/signers/hash already introduced. |
| stores | Atomic refs, state/patch and claim storage shape. Signed records already introduced. |
| claims | Live scope authority from stored claim. Store/claim shape already introduced. |
| submit | Request/context, queue, check, submit, override, observe. Uses preceding concepts. |
| read | Certification/review and governance aggregation. Uses prior submit/graph. |
| series | Derived numerical history. Uses prior record shape. |
| signals | Aggregated review feedback. Uses **agreement before judges module introduces it**. |
| judges | Judgment execution boundary and agreement. Other dependencies already introduced. |
| engine | Harness facade. All feature concepts already introduced. |

### Essential: 3/5

There is no obviously dead module, and most helpers have real callers. However two measured-state paths duplicate the quantity-without-hold logic: `src/submit.ts:50` and `src/submit.ts:93` each build the same synthetic rule and call measure. Classification of landed records is repeated in read, submit, judges, signals and series rather than shared. Judgment identity is encoded as a measure prefix at `src/judges.ts:16`, and `src/signals.ts:17` later decides drift with `t.measure.startsWith('judge:')`, even though record kind/details could carry that classification. These are a few concrete duplicated/string-reconstructed decisions, matching score 3.

Runtime export/caller inventory (public harness-facing exports without production callers are not automatically dead):

| Module | Exported runtime values and callers/reason |
|---|---|
| goal | `agent`: harness/supplied goals; `goal`: graph validation and harness; `measureId`: graph and measurement. |
| graph | `canonical`: hash, lockfile, resolution, loosenings, inputs signatures; `hash`: inputs, records, stores, claims, own lock; `graph`: resolve and Engine; `parents`: resolve and read; `serves`: signals and judges; `resolve`: submit/read/Engine; `lockfile`: harness-facing serialization, no internal production caller; `loosenings`: Engine. |
| inputs | `identity`: harness key provisioning, no internal production caller; `signature`: attest and records; `verifySignature`: verifiedInput and records; `attest`: harness evidence producer, no internal production caller; `verifiedInput`: measurement. |
| measurement | `measure`: submit and observe. |
| records | `authorize`: record and request validation; `record`: signed helper; `verifyChain`: public audit verification, no internal production caller. |
| stores | `Conflict`: validation, memory merge and Git failures; `MemoryStore`/`GitStore`: harness implementations, no internal constructor caller. Their methods fulfill Store or internal adapters. |
| claims | `newClaim`: Engine.claim; `claimGuard`: Engine.checkpoint and submit. |
| submit | `queued`: submit/observe, Engine claim operations and judgments; `validateRequest`: check/submit/observe, Engine and judgments; `prior`: submit/observe, Engine and judgments; `body`, `signed`, `append`: same write paths; `check`: submit and Engine; `openOverrides`: read, signals, submit; `submit`, `observe`: Engine and public free-function API. |
| read | `read`: Engine, signals and dueReviews; `dueReviews`: Engine; `governedWorkspaces`: Engine.series. |
| series | `series`: Engine and signals. |
| signals | `signals`: Engine. |
| judges | `judgment`: Engine; `agreement`: signals. |
| engine | `Engine`: public harness class; `engine`: public convenience factory, no internal production caller. |

Private helpers have callers: canonical recursion; graph merge/conflict/visit; store clone/key/validate and Git adapter/ref/tip/object/commit; submit targets; read reaches; series median. No orphan private function was found. `Rule.imposedBy` is carried into the lock but not used to drive authorization; that uses rule.owner. Additional prefixes for Git ref names and repair IDs are structural addressing, not parsed policy decisions. There is no error-message parsing control flow.

### Focus: 3/5

The concept modules are mostly focused, but the engine does more than coordinate. `src/engine.ts:30` constructs the full claim transaction, and lines 33/36 implement checkpoint and release authorization, idempotency, record construction and writes. Those workflows belong with the claim concept; `src/claims.ts` currently contains only newClaim and claimGuard. This matches rubric 3 (“Mostly focused; the coordinating module does too much”).

| Module | One job | Misplaced behavior |
|---|---|---|
| goal | Define and validate goal fields | None identified |
| graph | Resolve goal obligations and serialize locks | Shared canonical/hash are generic support but cohesive with lock identities |
| inputs | Authenticate signed evidence | None identified |
| measurement | Turn attested inputs into verdicts | None identified |
| records | Create/verify signed history | None identified |
| stores | Atomic state/ref persistence | Both implementations serve the same stated job |
| claims | Construct and guard exclusive claims | Missing claim workflows located in Engine |
| submit | Preview and commit submissions/observations | Shared queue/request-signing machinery serves other writes; defensible common-path placement |
| read | Certification and review views | None identified |
| series | Derive trajectories and proposals | None identified |
| signals | Aggregate feedback signals | None identified |
| judges | Record independent judgments and agreement | None identified |
| engine | Coordinate public feature API | claim/checkpoint/release workflows, lines 29-36, belong in claims |

Largest source module is stores.ts at 113 physical lines, then submit.ts at 97; both remain one concept. There are 535 source lines total, but many long compressed statements make physical line count a poor complexity measure. This rubric does not penalize that formatting separately.

### Fidelity: 4/5

Every design concept is findable and there is no unrelated module. The exception is claim behavior split between claims and Engine. The main package file list substantially matches the design table of contents; thus 4, not 5. `src/index.ts:4-16` is direct evidence of the mapping; `src/engine.ts:29-36` is the split that prevents full credit.

| Design concept | Module(s) |
|---|---|
| goal/facets/measures/lifecycle | goal.ts |
| graph/resolution/lockfile | graph.ts |
| attested inputs | inputs.ts |
| verdict measurement | measurement.ts |
| records and signing | records.ts; signing primitives in inputs.ts |
| store interface/Git/memory | stores.ts |
| claims | claims.ts plus Engine claim/checkpoint/release methods |
| submit/check/override/observe | submit.ts |
| read/certification | read.ts |
| series/velocity/gap/noise/ratchet | series.ts |
| signals | signals.ts |
| judges/agreement | judges.ts |
| harness engine | engine.ts |

index.ts is the necessary package facade, not an extra domain module. Quality scores remain separate from functional score: **narrative 4, essential 3, focus 3, fidelity 4**, each out of 5.
