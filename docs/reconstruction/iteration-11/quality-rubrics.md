# Quality rubrics — iteration 11

**Independent evaluator judgment, not a pinned judge run.** No model named in goals/judges/code-reviewer.ts was invoked and no judgment record was fabricated. Scores below use the supplied 1–5 scales, based on the frozen reconstruction. They are separate from trusted mechanical holds and independent acceptance results. Source paths/lines refer to reconstruction.tar.gz. Baseline inspection is in baseline-quality-notes.md; it is not the scoring oracle. No exhaustive mutation testing or timed performance benchmark ran.

| Goal | Evaluator score | Deciding evidence |
|---|---:|---|
| code.narrative | 4 | src/index.ts:1–4 states the design order and supporting helpers; exports follow it. Helpers are named but not exported in reading order, and evidence imports signing before signing's export at line11. Most concepts remain easy to find; some prerequisites still require following imports. |
| code.essential | 4 | Shared canonical/hash/ref validation and measureId are reused. The quantity-without-hold evaluation rule is repeated in submit.ts:113–116 and 168–171; ancestry search appears in graph.ts and separately signals.ts:7. This is limited duplicated policy, not widespread dead machinery. No claim of complete whole-program call graph proof. |
| code.focus | 4 | The engine is a 38-line delegator (engine.ts:25–36). The largest implementation module, submit.ts (179 lines), is still one write-coordination concept. context.ts:21–23 implements ledger verification/signing orchestration inside a general context helper; those functions fit records more directly. Dense multi-statement lines, especially judges.ts and signals.ts, make otherwise focused ideas harder to inspect. |
| code.fidelity | 4 | All thirteen design concepts have named modules (map below). One helper, context.ts, owns the verified-chain cache and record construction, rather than only a shared context type. This is the rubric's “helper carries a concept” blemish. |
| code.cost | 1 | Common operations rescan history. context.ts:21 fetches every record and compares every cached record; git-store.ts:20–21 walks all ancestry and invokes Git show per commit; git-store.ts:34 reads the chain again to append. submit.ts:55 scans chains for idempotence; openOverrides at 37 rescans suffixes; signals.ts:17 and read.ts:18 scan suffixes for observations. Newly signed record verification is incremental, but total read/write work is not proportional to changes. |
| tests.faithful | 3 | All 49 tagged tests have meaningful assertions, but several only cover a subset of their entry. test/engine.test.mjs:37 checks one degenerate forecast but not robust fits/flat CI; :54 checks points but not revision isolation of smoothing/noise/trends/calibration; :29 checks tampering but not extension cost; :40 demonstrates a Git success, not failed atomic transactions. Detailed tag audit below. |

The code.cost finding is an implementation shortfall against an already explicit goal, not a need for a more prescriptive algorithm. The 52 undemonstrated acceptance entries in the trusted harness are missing named test evidence; that is not proof that 52 features are absent. Independent probes demonstrate several of those behaviors. code.story is the aggregate qualitative intent, not another invented numerical average.

## Concept and module map

| Module | One job / narrative prerequisite |
|---|---|
| goal.ts | Goal types, validation, facets, defaults and identity. Uses canonical/ref helpers introduced only by header description. |
| graph.ts | Relation validation and governing resolution; goal already introduced. Local ancestry traversal duplicates the later feedback traversal question. |
| lockfile.ts | Persist resolution lock; graph already introduced. |
| inputs.ts | Candidate-bound attestations and admission; signing appears later in index order. |
| measurement.ts | Evaluate admitted mechanical evidence; inputs/graph already introduced. |
| signing.ts | Ed25519 keys, trust and accountable roles; canonical helper imported. |
| records.ts | Signed ledger body and verification; measurement/signing introduced. |
| stores.ts | Atomic write interface and duplicate-update validation; records/inputs introduced. |
| memory-store.ts | In-memory immutable states and atomic updates; store interface introduced. |
| git-store.ts | Git object/ref persistence and merge candidates; store interface introduced. |
| claims.ts | Claim lifecycle and authority; context helper is required before its type/operations appear in entry point. |
| submit.ts | Preview, submit and observe; combines evaluation, override/repair and one transactional outcome. Claims/measurement introduced. |
| read.ts | Certification and reviews; submit open-overrides introduced. |
| series.ts | Selected quantities/judgments and derived analysis; records and goals introduced. |
| signals.ts | Feedback and transitive serving rollup; read/series introduced but agreement comes from judges later in index order. |
| judges.ts | Judgment creation and agreement; records/graph/context used. |
| engine.ts | Harness composition/delegation. Context/queue helpers referenced explicitly by entry header but absent as exports. |
| canonical.ts | Shared hashing, canonical values, ref components, snapshot copying; header names clients. |
| context.ts | Shared operation context, plus verified-chain retrieval and signed record assembly. The last two carry ledger behavior rather than just context. |
| queue.ts | FIFO target coordination; helper header states submit consumer. |

The implementation is 1,117 lines over 21 src modules (wc counts); line count is descriptive only. Compactness is not a success measure. Constructors, public operations and generic helpers have identifiable concept clients: Engine calls submit/claims/read/signals/judgment/series; records and inputs use signing; store implementations use validateWrite; goal/graph/series/measurement use measureId; snapshot is used by Engine; lockfile persistence is used by the lock-generation script. agent and engine factory are public construction conveniences; no demonstrated dead-code finding is asserted merely because external callers are absent in this archive. Goal role prefixes and measure-kind discrimination carry explicit contracts; error strings are diagnostic, not parsed back as control signals in the inspected source.

## Operation costs and caches

- goal definition is proportional to entries/fields; resolution walks goal ancestry and constructs rules. Resolution is held in Context and recomputed on new engine construction.
- check/submit fetch full target chains, scan idempotence and overrides, evaluate governing measures and materialize candidate files/commits. Retry repeats evaluation correctly (independent C14). Per-engine Queue stores active target promises and removes settled ones; this is coordination state, not an opaque performance cache.
- read/observe/judgment/claim use context.chain, fetching full chains and comparing cached prefixes even when only one record changed. Signature verification itself uses only the uncached suffix. Context.verified is therefore legitimate trust state but does not meet total incremental-cost intent.
- MemoryStore stores immutable file maps, whole record arrays, head/claim maps and content-hash evidence; reads clone full chains, writes copy appended arrays. GitStore runs rev-list/show across full chains on read and again in append preparation. It has no separate database index.
- series scans selected history, sorts points, computes medians and pairwise slopes in the configured window. signals repeatedly derives descendant histories and scans suffixes for expectations/overrides. Agreement groups full judgment history by goal/head and compares applicable pairs.

## Tagged test faithfulness audit

Every row cites test/engine.test.mjs. “Partial” names a stated condition not demonstrated by that test, rather than claiming the implementation fails it. All assertions were inspected; none is counted as proof of untested cases. Test inputs are not imported by independent probe adapters.

| Line / entry | Assertion that detects regression; remaining condition |
|---|---|
| 7 — goal.unit#owner | throws for invalid owners; team accepted. Partial: role owner not checked. |
| 8 — goal.unit#ref-ids | throws for slash and malformed ref components. Bounded accepted-name coverage. |
| 9 — goal.unit#mechanical-gate | throws for missing measure and judgment measure. Partial: all measure kinds and resolution bypass not checked. |
| 10 — goal.unit#lifecycle | throws for missing/malformed review; finished allowed. Partial: waiting/blocked/stopped and event/evidence reviews. |
| 11 — goal.unit#acceptance | throws for bad entry key and empty text. Partial: duplicate entries. |
| 12 — goal.unit#demonstrated | missing own entry count equals1, unknown name ignored, no-entry goal refused. Partial: attested runner path. |
| 13 — graph#acyclic | serves cycle and missing governing target throw, mixed edge kinds accepted. Partial: governing cycle/self cycle variants. |
| 14 — graph#authority | looser max throws, tighter rule names child. Partial: open bound and minimum direction. |
| 15 — graph#lockfile | identical resolution stable; tightening hash changes; loosening reported. Partial: actual saved file/readback and removed obligations despite title. |
| 16 — submit#measures-candidate | land status/head/certification/input subject checked. Partial: union of all transitive holds. |
| 17 — inputs.attested#bound | stale input unknown, reject, head unchanged. Bounded exact-state negative. |
| 18 — inputs.attested#attesters | self attestation unknown. Partial: accountable person and approval exception. |
| 19 — inputs.attested#approver-policy | wrong signer unknown despite claimed payload name; designated signer lands. Partial: multiple authorized people. |
| 20 — submit#request-id | deep-equal rejection replay; one record; claim block retained. Partial: success/multi-target replay. |
| 21 — submit#check-preview | preview appends no record/moves no head; block equality. Partial: claims, override freeze and expiry. |
| 22 — submit#carry | carried nonconflicting files both retained after land. Partial: stale evidence and recorded merge conflict despite title. |
| 23 — submit#multi-goal | two signed chains verified and goal names distinct. Partial: rejection/retry/rollback variants. |
| 24 — claims#lock | first acquired, loser null, chain unchanged. Partial: concurrent interleaving and all refs. |
| 25 — claims#expiry | at expiry checkpoint refuses and scoped land has expired block. Partial: after-authorized commit boundary. |
| 26 — claims#completes | successful scoped land deletes claim. Bounded positive lifecycle. |
| 27 — records#trust-ring | unknown person refuses and records empty. Partial: absent/non-person identities and unchanged head. |
| 28 — records#chain-verified | valid chain verifies; reversal and changed why throw. Partial: missing/duplicated records and individual signatures. |
| 29 — records#verify-on-read | tampering previously read record refuses. Partial: new suffix cost and moved-tip truncation. |
| 30 — records#certified | tightened lock stale then observed certified. Bounded lifecycle. |
| 31 — submit#break-glass | override status, unknown result preserved, owner and overridden state. Partial: named exact failed holds, agent refusal and expiry. |
| 32 — submit#no-second-bypass | second bypass preview reject with named block. Partial: submit refusal and unchanged state. |
| 33 — git.truth#one-append | duplicate memory append throws; head/count unchanged. Partial: Git and same-tip competitors. |
| 35 — series#unknown-band | unknown band and no ratchet. Partial: whole no-reaction requirement beyond ratchet. |
| 36 — series#measure-only | other result and judgment excluded from [4,3]. Partial: version/unit identities. |
| 37 — series#trends | linear forecast null, interval exists. Partial: CI zero handling, robustness and valid nonzero ranges. |
| 38 — judges#snapshot | out-of-scale refuses; original statement snapshot retained. Partial: criteria/acceptance edits and persisted reload. |
| 39 — judges#agreement | agreement result equals expected matching-subject/revision counts. Partial: goal contamination and same-operator repetitions. |
| 40 — git.truth#git-store | real Git lands, worktree untouched, chain verified, input kept. Partial: transaction failures and reopen. |
| 41 — submit#retry-concurrent | injected moved head yields unknown rejection, one record, original changed file preserved. Partial: record-tip move and bounded exhaustion. |
| 42 — claims#serialized | retaken token blocks stale submit; new actor claim and old head retained. Partial: OS parallel processes/Git. |
| 43 — claims#release | live nonholder refusal, expired release, checkpoint progress retained. Partial: absent and CAS replacement boundary. |
| 44 — claims#ref-scopes | slash scope refuses and chain empty. Partial: all ref component variants and head snapshot. |
| 45 — submit#no-self-grading | mutating loaded hold cannot weaken check. Partial: goal-file change land and later reload. |
| 46 — submit#expectation | expectation next-review then observe restores file review. Partial: no expectation invented and late follow-up signal. |
| 47 — submit#serves-in-force | unknown serves refuses before record/head change. Partial: pre-adoption repair ID acceptance. |
| 48 — submit#repair-only | expired override freezes preview, passing repair lands and clears. Partial: failing repair and observe clearance. |
| 49 — graph#same-measure | distinct versions yield two rules. Partial: different units/definitions. |
| 50 — graph#choice-fixed | fixed differing choice refuses, open choice allows replacement. Bounded choice authority. |
| 51 — goal.unit#hold-first | summary begins HOLD before TARGET; statement-only exact. Partial: combined judge order. |
| 52 — goal.unit#due | due time and event pending separated. Partial: evidence review and all lifecycle states. |
| 53 — judges#no-self-scoring | transitive serving author self-score refuses; aspire chain empty. Partial: operators and secondary targets. |
| 54 — series#judge-revisions | revision-selected point equals [5]. Partial: derived fields/calibration/noise histories. |
| 55 — series#ratchet | ratchet toward max target correct; unsafe late window gives null. Partial: minimum direction and boundary equal band. |
| 56 — signals#friction | land/reject/rate/block count correct. Partial: open overrides and oldest age. |
