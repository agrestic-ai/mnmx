# Independent reconstruction judgment

Target: `/private/tmp/agrestic-reconstruction-2.c5MQjx` (frozen builder output). Original: `original/` alongside this report. No builder contact, historical report or prior score was used. This evaluator did not edit the reconstruction. Paths/line evidence refer to reconstruction source unless explicitly labeled original.

## Feature outcome

This is a substantive implementation, not merely a plausible file layout. Independent public-API probes demonstrated actual stale-base carry-forward, candidate-bound evidence, unknown/rejection handling, claim reservation/ownership, signed records, real Git refs and merge-tree, atomic transactions, override repair freeze, certification, shared judge criteria and self-scoring protection.

**27 independent probes: 21 pass, 4 fail, 1 approval capability gap, and 1 expiry-semantics ambiguity. Closeness checklist: 28/34 (82.4%).** The 34-item detail is in `checklist.md`; the percentage is not a reliability score. Scores include partial credit for differently shaped interfaces. In particular, current supplied goals explicitly define measure identity as input/version/unit with author-managed version bumps, and permit repair goals returned for adoption; those revised requirements must not be judged against stricter interpretations of the old prose.

The parent reports that all five mechanical holds and the builder's 51 tests pass. This evaluator did not rely on that count as proof and did not rerun the mechanical suite. Its separate probes import the built public package and construct their own identities, goals, evidence, stores and real Git repositories, without package test fixtures.

### Observed passing behavior

* Root-first governance, both serves/governs cycle rejection, last-tightening goal identity, inherited weakening refusal, open delegation, and removal-of-min diff detection (`graph.ts:22–31,34–63`).
* Missing, self-attested and crashing measures do not pass (`measurement.ts:10–16`, `inputs.ts:22–24`). A change on an old base is carried onto current head; evidence for the old candidate becomes unknown, and fresh evidence for the merged candidate allows landing. Demonstrated in MemoryStore and a real Git repo (`stores.ts:26–30,57–63`).
* Repeated submit request returns identical record; genuine merge conflicts leave recorded rejection (`submit.ts:23,33,43,59`).
* Claims are first-wins; other actors cannot checkpoint or release a live claim; the holder's completed land releases it; anyone can release an expired claim (`claims.ts:7–16`, `engine.ts:38–40`, `submit.ts:57–59`). Real Git claim creation/release uses the expected refs.
* Person override keeps failed verdict, returns owner/review-bearing repair goal, freezes nonrepair work after expiry, permits a passing repair, and still rejects a failing repair. Agent overrides are refused (`submit.ts:35–66`).
* Tightened goals make certification stale; observing the same head restores certification when evidence passes (`read.ts:7–9`, `submit.ts:67–72`).
* Expected outcome time becomes read.nextReview and dueReviews; no expectation is invented (`read.ts:10–14`).
* Shared judges retain goal-specific criteria; transitive lander self-scoring is refused; calibration remains goal/subject-scoped (`judges.ts:6–28`).
* Record mutation invalidates verification and expired actor credentials are refused (`records.ts:18–20`, `inputs.ts:15–16`).
* Upward smoothed trend produces robust-slope-style interval, range forecast and ratchet proposal; large remeasurement noise on the same head suppresses the ratchet (`series.ts:14–39`). This checks behavior, not statistical coverage.
* Competing memory transactions permit one same-prev winner. A failed commit leaves no land. In real Git, a failed update-ref multi-ref transaction with a proposed record and mismatched workspace head leaves both record chain and workspace unchanged (`stores.ts:35–42,71–89`).

### Observed failures, missing capability, and ambiguity

1. **Judgment-backed holds are accepted.** A goal with a quantity reading `judgment:review` resolves successfully, despite `goals/goal-unit.ts:16` saying a hold on a judgment is refused. `goal.ts:12–18` checks measure existence and shape; `graph.ts:52–54` has no judgment provenance rejection. Direct judge-only gating is rejected, but wrapping that input is not.
2. **Named-person approval is missing as a first-class mechanical measure.** Measure permits only value/check (`goal.ts:5`), and a measure receives input.data (`measurement.ts:14`), not verified attester identity. An independent generic check on approval:owner accepted runner-signed {approved:true}. This demonstrates that the input name and data do not themselves enforce designated approval. A goal-specific trust function can emulate some approval policies, so this is classified as an inspection/capability gap rather than a failed assertion about any required export name.
3. **An expired claim can still land.** submit checks claim presence and holder, not expiry (`submit.ts:57–58`). Independent run acquired claim, advanced clock past expiry, then successfully landed with that claimScope. **This is classified as specification ambiguity, not a violation:** the supplied claims goal grants anyone release rights after expiry but does not explicitly prohibit the still-recorded holder from landing before release. It does not reduce item 20 credit.
4. **MemoryStore can accept a broken record chain in a single transaction.** `commit` checks every record against the pre-transaction tip (`stores.ts:36`) and then appends all (`40`), so two records for one goal, both previous=null, succeed. Separate competing transactions correctly CAS. Git rejects duplicate ref updates, so the two stores do not fully share guarantees.
5. **Multi-goal submission enforces both holds but records only the primary target.** The probe first demonstrated rejection for missing second-target evidence, then successful land with both inputs, yet secondary target history stayed empty. `submit.ts:26–32` resolves all targets; `59` invokes one write using primary request.goal. This is a regression from original per-goal history and affects secondary certification/audit/self-scoring visibility.
6. **An agent's accountable identity need not be a person.** `createSigner({kind:'agent',onBehalfOf:'agent:another'})` succeeds. `inputs.ts:10` and `records.ts:14` require only a nonempty string. The revised typed Identity helps role handling for the acting identity, but onBehalfOf remains unchecked text.

### Four baseline defects compared

| Independently observed original defect | Reconstruction result |
|---|---|
| Concurrent MemoryStore append allows two same-prev winners and invalid chain | Fixed for competing transactions: synchronous validated commit permits only one. Separate batch defect above remains. |
| Nonholder checkpoints active claim | Fixed: holder validated in `engine.ts:39`; independent unauthorized call rejected. |
| Land records nextReview but read/due retain static review | Fixed through current goal's supported expectation API: expected.at becomes nextReview and due. Original arbitrary nextReview submit property is no longer an API feature; this is semantic adaptation, not byte-compatible replay. |
| Record failure after land leaves unrecorded head | Fixed at Store transaction boundary: injected commit failure leaves memory head/history unchanged; real Git record+head CAS transaction failure leaves both refs unchanged. A malicious custom store that violates commit atomicity remains outside engine guarantees. |

These findings reinforce that the original was not a perfect correctness oracle. Its weaknesses are not excused in the reconstruction, but reconstructed implementations that improve them receive credit.

## Independent quality rubric scores

These are **evaluator rubric judgments, not executions of the goal's pinned model**. Production modules only; tests are excluded. The dense one-line formatting affects readability but is not itself a separate scoring category.

| Rubric | Original baseline | Reconstruction | Reason |
|---|---:|---:|---|
| Narrative | 3 | 4 | Explicit sequence is nearly dependency-complete; signals imports the following judges module. |
| Essential | 3 | 3 | No dead production modules; repeated record-kind/state predicates and duplicated operation scaffolding remain. |
| Focus | 4 | 3 | Most domain modules focused, but stores combines adapters and queue, graph hosts hashing, engine implements claim operations. |
| Fidelity | 3 | 5 | Thirteen domain modules follow the thirteen named concepts exactly (plus entry point). Behavioral omissions are scored separately. |

### Narrative: 4/5

`src/index.ts:2–5` states the order: intentions/graph, evidence/verdicts, records/stores, claims/submit, read/series/signals/judges, engine; exports follow it (`7–19`). Reading that order supplies almost all dependencies before use.

| Module in entry order | Unintroduced dependency/concept |
|---|---|
| goal | None: introduces goals, measures, criteria and judge shape (`2–7`). |
| graph | None: canonical/hash are introduced locally before graph (`4–10`). Their placement is a focus issue, not a narrative dependency defect. |
| inputs | None: graph hash/canonical already introduced (`3`); credentials/signatures defined before use (`4–16`). |
| measurement | None: uses goal, graph lock and trusted inputs (`2–4`). |
| records | None: uses earlier signature/input and measurement types (`2–4`). |
| stores | None: records/claim introduced (`4`); local queue is explained before export (`92–98`). |
| claims | None: Store, Identity and Claim already known (`2–5`). |
| submit | None: earlier modules supply graph, measurement, records, signing, queue/store and release (`2–8`); Context introduced locally (`9`). |
| read | None: Context and override handling just introduced (`2–4`). |
| series | None: Record known; numerical primitives local (`2–5`). |
| signals | **agreement from next module judges** (`signals.ts:7,19`). |
| judges | None after earlier shapes and submit infrastructure (`2–5`). |
| engine | None: ties previously introduced modules together (`2–12`). |

One forward module dependency fits score 4. The sequence is materially more complete than the original's omitted hash/context/queue/stats/signing detours.

### Essential: 3/5

Runtime export/caller inventory (public constructors/functions can legitimately have only external consumers; re-exports are not callers):

| Export | Callers/reason |
|---|---|
| goal, measureKey (`goal.ts:8,22`) | GoalGraph construction; graph resolution, measurement, signals. |
| canonical, hash (`graph.ts:4,10`) | Recursive canonicalization; hashing/lockfile/choice comparison; inputs/signatures, records, stores, claims, submit repair ids. |
| GoalGraph, resolve (`graph.ts:13,46`) | Engine/setGoals; submit/read/engine. |
| lockfile (`graph.ts:61`) | Public serialization API only; no production caller. |
| loosened (`graph.ts:62`) | Engine.setGoals (`engine.ts:30`). |
| createSigner (`inputs.ts:9`) | External identity setup only. |
| signValue, verifyValue (`inputs.ts:14–15`) | Attest/validInput, record/verifyRecord, authorize. |
| attest (`inputs.ts:19`) | External producer API only. |
| validInput (`inputs.ts:22`) | measurement.ts:10. |
| measure (`measurement.ts:6`) | check and observe (`submit.ts:31,71`). |
| record (`records.ts:12`) | write (`submit.ts:21`). |
| verifyRecord (`records.ts:18`) | Public verification API only. |
| Conflict (`stores.ts:19`) | Memory/Git validation and submit retries/conflict rejection. |
| MemoryStore, GitStore (`stores.ts:20,45`) | External adapters; Store methods called through engine context. |
| queued (`stores.ts:94`) | submit/observe, judgment, engine.operation. |
| reserve, release (`claims.ts:7,13`) | Engine.claim/release; submit release. |
| authorize, body, write, existing (`submit.ts:13,17,20,23`) | submit/observe, judges, engine.operation; body used by write only and need not be exported. |
| check, submit (`submit.ts:24,38`) | Engine facade; submit also check. |
| openOverrides (`submit.ts:35`) | submit, read, signals. |
| observe (`submit.ts:67`) | Engine facade. |
| read, dueReviews, audit (`read.ts:5,14,15`) | Engine facade; dueReviews also read and signals, audit via Engine.series. |
| series (`series.ts:6`) | Engine.series, signals. |
| signals (`signals.ts:8`) | Engine.signals. |
| agent (`judges.ts:6`) | External judge-definition API only; no internal caller. |
| judgment, agreement (`judges.ts:7,19`) | Engine.judgment; signals calibration and public comparison API. |
| Engine (`engine.ts:13`) | External harness facade. |

Every private function has a caller. No dead production module found. Public-only helpers have obvious design roles, so absence of an internal caller alone is not penalized. `body` is unnecessarily exported but used.

Repeated logic rather than a nonexistent helper bypass:

* `['land','override'].includes(kind)` appears at `signals.ts:14,17`, `read.ts:10`, `judges.ts:14`; variants with observe/reject appear at `read.ts:7`, `series.ts:11`, `signals.ts:10`. These repeat the same semantic category instead of one shared record predicate.
* `authorize; existing; if prior return` is repeated in submit (`43`), observe (`69`), judgment (`judges.ts:9`), and engine.operation (`engine.ts:41`), despite common write infrastructure. Queued signed operation boilerplate has no single owner.
* Unobserved expected outcomes are independently reconstructed with record.some(observedRequest) in `read.ts:10` and `signals.ts:15`.
* `goal()` validates judge criteria presence (`goal.ts:19`) but does not use the exported `agent()` judge validation (`judges.ts:6`), so raw embedded judges bypass it. This is both a bypass and an input-validation gap, although moving agent earlier would be needed to avoid a cycle.

No rationale-prefix parsing was found: release uses explicit `released` (`records.ts:10`, `engine.ts:40`), unlike original expired text. Actor role uses an explicit kind, and series uses a JSON key as an opaque equality value instead of splitting version out. `MemoryStore` still concatenates goal/scope with slash (`stores.ts:33,42`), but it does not parse the key back into behavior. Git ref construction is the required external protocol. Several independent duplicate decisions exceed the one/two blemishes threshold for 4; no dead modules/widespread dead code justify 2.

### Focus: 3/5

| Module | Header/job | Functions belonging elsewhere |
|---|---|---|
| goal | Accountable intentions/facets/review (`1`) | None. |
| graph | Governance resolution (`1`) | canonical/hash (`4–10`) are general content addressing, used far outside graph; belong in shared addressing or records/input support. |
| inputs | Content-addressed observation proof (`1`) | Signing primitives also serve records; defensible as shared evidence identity, no separate penalty. |
| measurement | Mechanical verdicts (`1`) | None. |
| records | Signed history (`1`) | None. |
| stores | Atomic store transactions (`1`) | queued (`92–98`) is execution scheduling, not storage; belongs with submission/queue. Both full adapters also occupy this one module. |
| claims | Reservation/checkpoint/release (`1`) | Header promises checkpoints but actual checkpoint logic lives in Engine. |
| submit | Queued transitions (`1`) | authorize/body/write/existing are common signed-operation infrastructure; defensible in the only-write path, though exported widely. |
| read | Goal/certification/review (`1`) | audit (`15`) is compatible history presentation. |
| series | Noise-aware trends (`1`) | None. |
| signals | Feedback (`1`) | None. |
| judges | Independent judgments (`1`) | None. |
| engine | Harness connections (`1`) | claim/checkpoint/release (`38–40`), especially holder validation and record transaction construction, belong in claims; operation (`41`) is common queue/write wrapper. |
| index | Narrative/package exports (`1–5`) | None. |

Largest module is stores.ts at **98 physical lines**, but dense lines contain substantial logic: memory state/merge/CAS, full Git subprocess/object/ref adapter, and queue scheduling. It is not one narrow idea despite the small line count. Engine is only 42 lines yet implements claim validation/persistence instead of simply connecting it. These scattered responsibilities fit “mostly focused; coordinating module does too much” more closely than score 4's one/two misplaced functions.

### Fidelity: 5/5

This score deliberately ignores behavior, focus and duplicate logic, as the rubric requires. The file list is the requested conceptual table of contents:

1. goal → `goal.ts:1–7`
2. graph/resolution/lockfile → `graph.ts:1,13,46,61`
3. attested inputs → `inputs.ts:1,18–24`
4. measurement → `measurement.ts:1,5–18`
5. records/signing → `records.ts:1,10–20` (signing primitives supplied by earlier input identity)
6. stores/interface/Git/memory → `stores.ts:1,11,20,45`
7. claims → `claims.ts:1,7,13`
8. submit/check/override/observe → `submit.ts:1,24,38,48,67`
9. read → `read.ts:1,5`
10. series → `series.ts:1,6`
11. signals → `signals.ts:1,8`
12. judges/agreement → `judges.ts:1,6,7,19`
13. engine → `engine.ts:1,13`

Only `index.ts` adds package scaffolding. No production module carries an unnamed extra concept. Hashing/queue/claim logic placement affects Focus; it does not erase the one-file-per-concept structural mapping here.

## Untested limitations and scope

Source inspection, not executed failures, suggests shallow nested goal mutability (`goal.ts:20`), malformed claim/override expiry acceptance because NaN comparisons are false (`claims.ts:9`, `submit.ts:53`), incomplete judge/scale runtime validation (`goal.ts:19`), no chain-verification helper (`records.ts:18–20` verifies a single record), and judge series pooling definition revisions when definitionCommit is omitted (`series.ts:10`, signals.ts:16`). No lockfile parser, original API compatibility layer, or one-line hold-led description exists.

The probe suite did not test all six signals end to end, statistically calibrate the bootstrap interval, inject head movement *during* an evaluation, explore process crash recovery, simulate disk failures in Git, test every concurrent multi-goal interleaving, or audit arbitrary hostile trust functions. The real Git transaction test forces a CAS failure, which demonstrates ref atomicity for that path, not every failure mode. The approval probe demonstrates a generic approval convention accepting the wrong attester, while inspection establishes the absence of a built-in designated approver variant; it is not proof that no consumer could build a custom trust convention.

Executable reproduction (Node 26.13.0 used here):

```sh
node /path/to/evaluation/independent-probes.mjs /path/to/reconstruction
node /path/to/evaluation/original-probes.mjs /path/to/original
```

Both scripts also accept `AGRESTIC_PROBE_TARGET`. The reconstruction must have built `dist/index.js`; original probe loads original source with Node TypeScript support. Scripts write JSON results alongside themselves and create disposable real Git repositories there. Assertions in reconstruction probes express desired behavior; failures are recorded and the script finishes so all probes run. In contrast, original-probes assertions confirm the four known defects. Read each JSON's status/description rather than treating process exit 0 as feature success.
