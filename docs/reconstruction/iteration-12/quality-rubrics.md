# Quality rubrics — iteration 12

Independent evaluator judgments on frozen reconstruction.tar.gz, not a pinned judge run. No model named in the goal judge definition was invoked. Source lines below refer to that archive. All 67 test assertions were inspected; no exhaustive mutation test or production performance benchmark ran.

| Goal | Score | Deciding evidence |
|---|---:|---|
| code.narrative | 4 | index.ts:1–4 supplies a design reading order and names supporting helpers. inputs.ts:3 uses signing before its export at index.ts:10; signals.ts:5 uses judges before index.ts:18. The conceptual order holds, with these forward dependencies. |
| code.essential | 4 | measureId is the shared identity helper, but submit.ts:89 reconstructs its hash fields manually. Helpers have concept clients and public operations have harness reasons; no broad dead-code finding. |
| code.focus | 4 | Engine delegates operations, but engine.ts:37–40 defines recursive goal snapshotting, a definition concern. signals.ts:6–9 gathers governed series records, fitting series more directly. Largest module goal.ts (174 lines) remains one idea: typed goal definitions and validation. |
| code.fidelity | 4 | Every design concept has a named module, including records/signing and stores/Git/memory. context.ts:22–31 owns authorization, chain retrieval, record construction and atomic append, carrying record-path concepts under a helper name. |
| code.cost | 1 | Common reads/writes rescan history. records.ts:42 compares every prior record using canonical; :44 rebuilds the seen set. git-store.ts:23–29 walks every record commit, then :39 rereads the chain during append. submit.ts:121 scans histories for request id; :46 scans override suffixes. |
| tests.faithful | 3 | Most tagged tests have direct assertions, but several omit conditions, and two test adjacent behavior: engine.test.mjs:29 repeats an existing request ID so check returns stored prior results, and :50 changes previous without re-signing, causing content-hash rejection before duplicate detection. See complete audit below. |

The code.cost score is an inspection shortfall against the explicit goal, not a new algorithm requirement. 36 missing named entry tests in measurement.json are demonstration gaps, not proof of 36 missing features. code.story is aggregate intent; no numerical average is invented.

## Concepts, module jobs and reading prerequisites

| Module | Job and prerequisite / misplaced concern |
|---|---|
| goal.ts | Typed facets, ownership, lifecycle, validation, measure identity. canonical helper is named in entry header. |
| graph.ts | Relation validation, transitive resolution, locks and loosenings; uses goals already introduced. Lock is included here rather than a separate module. |
| inputs.ts | Candidate-bound attestations and admission; signing used before introduction. |
| measurement.ts | Mechanical verdicts; uses graph, inputs and goal identity. |
| records.ts | Record signatures and chain verification; signing is introduced immediately afterward. |
| signing.ts | Identity keys, ring and accountability; canonical helper. |
| stores.ts | Atomic write interface and shape validation; records and evidence known. |
| memory-store.ts | Immutable file states and atomic in-memory updates. |
| git-store.ts | Deterministic Git candidates, refs and transactional writes. |
| claims.ts | Claim acquisition, checkpoint, release and authorization; context helper carries record-path prerequisites. |
| submit.ts | Evaluation, preview, submit, override/repair and observe. Single coordinated write concept. |
| read.ts | Certification, reviews and hold-first summary. |
| series.ts | Selection, smoothing, noise, trends, forecasts and proposal. |
| signals.ts | Derived feedback and rollup; governed series gathering would fit series; judges dependency appears later. |
| judges.ts | Judgment creation, serving-graph lookup and agreement. |
| engine.ts | Construction and public delegation; recursive goal snapshot belongs with goal definitions. |
| canonical.ts | Hashing, stable encoding, ref/date validation; header names concept consumers. |
| context.ts | Shared context plus authorization and record append path; helper carries a design concept. |
| queue.ts | Per-store serialization; header names workspace request consumers. |

All 20 src modules total 1,154 lines. Compactness is descriptive, not a quality measure. Export clients were traced: Engine calls read/check/submit/claims/judgment/series; claims/submit/judges use context; stores use validateWrite; goal/graph/measurement/series use measureId; signing/records/inputs use canonical/hash. Standalone public functions remain harness entry points even where only Engine calls them internally; goal/agent/key factories and loosenings have valid public purposes. No unexplained unused implementation module was found. Role and namespace prefixes implement explicit goal contracts, not parsed diagnostic strings. The single identity hash duplication is at submit.ts:89.

## Cost and retained state

- Definition/resolve traverses goal fields, relation edges and inherited rules. The resolution maps memoize each goal's rules within a resolution and live as the engine's in-force definition state.
- Check and submit retrieve full chains for idempotence and overrides, perform candidate construction, measure rules, and retrieve chains again to sign. Retries repeat this work. openOverrides uses suffix scans and can grow quadratically with record count.
- Read, observe, claim, checkpoint, release and judgment all use context.chain, which asks store.records for the entire chain. ChainVerifier keeps prior tips/records but canonical-compares the whole prefix and reconstructs a seen set. Only new signatures are verified; total work still grows with full history.
- MemoryStore clones full record arrays and copies arrays on append. Its state, head, claim and input maps represent store data. GitStore walks the entire ancestry with several subprocesses per record and again checks full records before appending. No separate index/database exists.
- Series scans and sorts selected history, computes rolling averages and all pairwise slopes; slope construction is quadratic in point count. Signals repeatedly call read/series and scan records for follow-up, sizing and open overrides; rollup repeats this per serving goal. Agreement compares matching judgment/operator groups and pairs, also potentially quadratic.
- queue.ts uses WeakMap<Store, Map<workspace, Promise>> for live coordination and deletes settled entries. ChainVerifier.tips is trust state but does not avoid full-prefix work. Graph maps hold static resolved state. There is no opaque cache or shortcut asserted beyond these.

## Every tagged test: assertion and unchecked condition

Rows are source inspection, not new executed failures. All rows refer to test/engine.test.mjs unless noted. “Partial” does not mean the implementation fails.

| Line / entry | Detecting assertion; limitation |
|---|---|
| 12 — goal.unit#owner | Invalid owners throw, team accepted; role positive covered elsewhere, not this test. |
| 13 — goal.unit#ref-ids | Invalid IDs throw; bounded ref-name set. |
| 14 — goal.unit#lifecycle | Missing/malformed review throws, finished allowed; waiting/blocked/stopped and event/evidence variants partial. |
| 15 — goal.unit#acceptance | Invalid key and empty entries throw; duplicate property cannot be represented in this fixture. |
| 16 — goal.unit#demonstrated | No-entry demonstrated refuses; one missing entry yields reject/value1 through trusted runner. Extraneous/duplicate input entries untested. |
| 17 — goal.unit#mechanical-gate | Missing measure and quantity/boolean mismatch throw; approval positive and judgments elsewhere. |
| 18 — goal.unit#judgment-provenance | Both namespaces refuse via definition and raw resolution; direct regression-sensitive negative. |
| 19 — goal.unit#defaults | Default owner inherited and override honored; nextReview/default chaining partial. |
| 20 — graph#acyclic | Both relation cycles and missing ref throw, cross-kind edges accepted; self and longer cycles partial. |
| 21 — graph#authority | Loose max refuses, strict max binds child; min/open variants absent. |
| 22 — graph#same-measure | Different versions retain two rules; units/definitions absent. |
| 23 — graph#choice-fixed | Different fixed choices refuse; open delegation absent. |
| 24 — graph#lockfile | Stable/changed hash and loosening count; no persisted lockfile/reload or removed-rule check. |
| 25 — submit#measures-candidate | Land candidate/head/value/certification asserted; transitive union partial. |
| 26 — inputs.attested#bound | Stale evidence unknown/reject with head unchanged; bounded exact-state negative. |
| 27 — inputs.attested#attesters | Agent and owner attestation unknown; trusted runner and accountability combinations partial. |
| 28 — inputs.attested#no-substitute | Runner/other person cannot substitute for named approval; positive named approver elsewhere independent. |
| 29 — inputs.attested#replay | Stored inputs are retrieved, but check repeats requestId, so priorOutcome returns stored results without consuming those inputs. Would pass if replay measurement broke. |
| 30 — records#signing | Valid signed record accepted, changed why refused; individual actor/engine signature corruption not separately asserted. |
| 31 — records#trust-ring | Absent/agent/runner/unknown accountability refuses, records empty; engine identity/head unchanged not asserted. |
| 32 — records#certified | Tightened lock stale then observe certified; direct bounded lifecycle. |
| 33 — records#reject-blocks | Claim block survives reject record and replay; every non-measure block class partial. |
| 34 — submit#request-id | Success/reject replay deep-equal and chain length unchanged; multi-target replay absent. |
| 35 — submit#check-preview | Missing claim check rejects, records/head unchanged; no same-request submit comparison or override freeze. |
| 36 — submit#carry | Carried stale evidence becomes unknown rejection; successful merge and genuine conflict not asserted. |
| 37 — submit#multi-goal | Two records share request/head and land; independent signatures, rejection and rollback absent. |
| 38 — submit#break-glass | Person override retains unknown and owner, state overridden, agent rejects; exact holds/expiry boundary partial. |
| 39 — submit#repair-only | Expired override rejects ordinary submit, repair lands and clears; failing repair and observe clearance absent. |
| 40 — submit#no-second-bypass | Second bypass rejects with specific block; head/claim unchanged absent. |
| 41 — submit#serves-in-force | Unknown serves rejects, no records; known repair pre-adoption elsewhere, head unchanged absent. |
| 42 — submit#expectation | Expectation review restored by observe; missing expectation and timing variants partial. |
| 44 — claims#lock | Second claimant throws with unchanged records; Git ref and simultaneous competition absent. |
| 45 — claims#checkpoints | Nonholder checkpoint refuses; holder progress retained; expired checkpoint elsewhere. |
| 46 — claims#release | Live nonholder release refuses, expired other releases and keeps checkpoint; CAS replacement partial. |
| 47 — claims#completes | Scoped land deletes claim; atomic failure absent in this test. |
| 48 — claims#expiry | Exact expiry refuses checkpoint and land with reason, ref retained; post-authorization boundary separate. |
| 49 — claims#ref-scopes | Slash scope refuses before records; more invalid refs and all state unchanged partial. |
| 50 — git.truth#one-append | Duplicate appends throw and records unchanged, but modified previous invalidates signed hash: validateWrite rejects hash before duplicate test. No valid duplicate or same-tip competitors. |
| 51 — git.truth#write | Memory failed head CAS leaves head/claim unchanged; real Git/record/input failure absent. |
| 52 — git.truth#git-store | Real Git land, ref/record/input/certification checked. Working tree status is captured but unused; checks old commit contents, not unchanged working tree. No reopen/failure. |
| 53 — judges#snapshot | Statement snapshot retained and invalid score refuses; criteria/acceptance later edit and persisted reload absent. |
| 54 — judges#no-self-scoring | Own landed head cannot be judged by author; transitive serves/secondary target/operators absent. |
| 55 — series#unknown-band | Unknown noise and proposal null despite repeated successes; all reactive views partial. |
| 56 — series#judge-revisions | Exact revision has one point and unknown noise; no value assertion or derived-field/calibration isolation. |
| 57 — records#verify-on-read | Changed prior record refuses on read; total extension cost and truncation partial. |
| 58 — records#chain-verified | Reverse/missing/duplicate chain refuses in fresh engine; individual signatures elsewhere. |
| 59 — submit#one-write | Injected store false yields conflict with unchanged records/head/claim/input; genuine Git failure absent. |
| 60 — submit#retry-concurrent | Actual moved head plus failed CAS leads to unknown rejection and competing files retained; record-tip race/exhaustion absent. |
| 61 — submit#no-self-grading | External goal mutation cannot weaken loaded max; goal-file landing/reload absent. |
| 62 — submit#queue | Two concurrent submits land in order with both files and record request order; multi-instance/process variants partial. |
| 63 — claims#serialized | Replaced claim actor retained and submit rejected with reason; only public store replacement, no Git/OS race. |
| 64 — claims#expiry-boundary | Clock advances after authorization and land succeeds; pre-authorization expiry tested separately. |
| 65 — goal.unit#hold-first | HOLD before target and statement-only text; judge combined order absent. |
| 66 — goal.unit#due | Overdue timed and event reviews separated; evidence and lifecycle variants absent. |
| 67 — series#measure-only | Unrelated quantity and reject excluded; judgment and version/unit identities not in fixture. |
| 68 — series#ratchet | Proposal value, late spike refusal and goal immutability; min direction and judge-selected exclusion absent. |
| 69 — series#trends | Exact linear forecast null with interval; robust outlier fit, zero-crossing and nonzero range absent. |
| 70 — series#noise | Same-head spread equals3; declared band and revision-isolated remeasurement partial. |
| 71 — judges#identity | Missing/wrong/empty/mismatched judge revision refuses before record; positive valid revision elsewhere. |
| 72 — judges#agreement | Judge agreement .5, operator0, same-subject comparisons2; goal/revision contamination and repetition absent. |
| 73 — signals#friction | Rejection rate and hold count asserted; total counts, overrides and oldest age absent. |
| 74 — signals#follow-up | Due expectation appears then observe clears; overdue flag and no-expectation partial. |
| 76 — git.truth#candidate | Real Git merge deterministic twice and retains both changed files/head; explicit clock variation absent. |
| 77 — git.truth#record-refs | Record and claim refs exist, release deletes claim and keeps records; independent busy-goal contention absent. |
| 78 — git.truth#updates | Actual failed Git head CAS preserves claim and records; head/input assertions absent. |
| coverage.test.mjs:7 — build.tests#names-entries | Every recognized title tag exists in goals; regex does not inspect runtime subtests or assertion semantics. |
| coverage.test.mjs:8 — build.tests#one-entry | At most one # per title; one-condition faithfulness requires the source audit above. |

Type fixture test/types.ts checks four negative facet combinations with @ts-expect-error and one valid quantity. These are useful type constraints, but no passing tagged goal.unit#typed-facets test is recorded by the trusted runner.

## Deciding source excerpts

- Narrative, src/index.ts:1: “Read in this order: goals, graph, inputs, measurement, records/signing, stores,”; inputs.ts:3 imports `type Signer, type KeyRing` from signing before that concept's entry export.
- Essential, src/submit.ts:89: `hash({ from: x.measure.from, version: x.measure.version, unit: x.measure.unit })` duplicates the identity fields in goal.ts:174's `measureId`.
- Focus, src/engine.ts:37–38: “Preserve callbacks while isolating the in-force definitions from harness mutation” followed by `function snapshot<T>(value: T): T` locates definition copying inside the coordinator.
- Fidelity, src/context.ts:1: “Shared operation context supplies resolution, trust and signed atomic appends”; :30–31 then implement `record` and `append`, substantive record-path behavior.
- Cost, src/records.ts:42: `prior.records.some((r, i) => canonical(r) !== canonical(records[i]))`; git-store.ts:23: `while (tip)` walks history, and :39: `const prior = this.records(a.goal).at(-1)?.id ?? null;` repeats it for append preparation.
- Tests, test/engine.test.mjs:29: `assert.deepEqual(s.engine.check({...req,inputs}).results,out.results)` keeps the submitted request ID; src/submit.ts:119–120 returns `prior` immediately. Test :50 constructs `record:{...out.records[0],previous:out.records[0].id}` and asserts a throw without re-signing that record. stores.ts:47–49 validates its content hash first. These excerpts justify partial-faithfulness scoring independently of any hypothetical mutation run.
