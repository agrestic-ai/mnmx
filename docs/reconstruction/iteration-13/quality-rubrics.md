# Independent quality rubrics — iteration 13

These are separate evaluator judgments of the frozen source, not executions of the pinned `claude-fable-5-1` judge. The trusted harness passes 16/16 mechanical holds and all 105 tagged tests; those facts do not establish quality scores. All source modules and all actual tagged tests were inspected. No mutation-testing campaign or production benchmark ran. Source citations below refer to reconstruction.tar.gz.

| Goal | Score / 5 | Deciding evidence |
|---|---:|---|
| code.narrative | 4 | index.ts:1–3 supplies a complete design reading order. Concept modules follow it, but claims.ts:5 and submit.ts:2 use Engine's authorization/record/history services before engine.ts introduces those substantive behaviors; the late coordinator carries prerequisites. |
| code.essential | 4 | Shared measureId, claimProblem, openOverrides, validation and signing helpers have real callers. Small repeated result-input extraction in submit.ts:138–139 and :180–185 could share the same rule; no broad dead-code finding. |
| code.focus | 3 | Most modules stay focused. Engine coordinates but also authorizes actors and constructs/verifies records and manages verified histories (engine.ts:59–77), responsibilities of signing/records. Largest module is goal.ts, 206 lines, one definition/validation idea; submit.ts is 190 lines. |
| code.fidelity | 4 | Every design concept has a named module, including separate graph and resolution. canonical.ts's header describes encoding for signatures/inputs/locks, but its refComponent and timestamp functions at :15–19 serve definition/claim/submit validation without that role explained. Engine also carries record-path responsibilities. |
| code.cost | 1 | Common operations still rescan or copy history. engine.ts:69–71 concatenates and structured-clones all retained records; submit.ts:82 scans them for request replay and :47 searches history repeatedly for overrides. Incremental store retrieval and signature verification are improvements but do not satisfy change-proportional overall operation cost. |
| tests.faithful | 3 | Most tags directly test their condition; several omit stated parts. test/engine.test.mjs:62 uses a modified previous pointer without re-signing, so store hash validation throws before the duplicate-append property under its tag is reached. Full audit of all105 tags below. |

No overall average is invented for code.story. The cost and test-faithfulness concerns are inspection findings against existing clear goals, not a reason to weaken goals or change frozen cases.

## Module roles and reading order

| Module | Role; prerequisites or misplaced work |
|---|---|
| goal.ts | Definitions, facets, measure identity, validation and summary. Canonical helper identified in index header. |
| graph.ts | Separate relation DAG validation and traversal; uses goals. |
| resolution.ts | Root-first rules, hashes, lockfile and loosening diff; uses graph and goals. |
| signing.ts | Identity-bound signers and trust ring; canonical helper. |
| inputs.ts | Attestation and evidence admission; uses signing and measure definitions. |
| measurement.ts | Mechanical verdict and quantity collection; uses inputs, rules, identity. |
| records.ts | Record shape, double signing and chain verification; uses signing and results. |
| stores.ts | Store interface and indivisible write validation; records/inputs already introduced. |
| memory-store.ts | File states and atomic memory writes; store contract. |
| git-store.ts | Git candidates, record/evidence/claim refs and atomic update-ref; store contract. |
| claims.ts | Claim lifetime and progress; depends on as-yet-unintroduced Engine history/record/authorization. |
| submit.ts | Candidate evaluation, preview, commit, override/repair and observe; same late Engine services. |
| read.ts | Certification, review and summary; openOverrides and Engine history. |
| series.ts | Governed history selection, smoothing, noise, robust slope and forecasts/ratchets. |
| signals.ts | Feedback and serves rollup; agreement from judges introduced next. |
| judges.ts | Judgment admission/provenance, self-scoring and agreement. |
| engine.ts | Public coordinator plus authorization/record construction/verification cache; latter work belongs with signing/records. |
| canonical.ts | Shared encoding/hash plus ref/time validation; header only explains first role. |
| queue.ts | FIFO sequencing helper; header explains submission consumer. |
| index.ts | Public reading order and exports. |

There are 20 source files and 1,494 lines. These counts describe the artifact, not its quality. The graph/resolution separation and both stores are explicit; no concept is missing from the file list. Functions outside each module's job are the Engine record-path methods above and the unexplained validation helpers within canonical. Other modules' functions fit their stated jobs.

## Export and helper audit

Runtime exported functions/classes/constants were traced by their public purpose and internal callers. Type-only exports supply the documented request/result/store contracts.

- goal/demonstrated/agent are harness definition factories; validateGoal is called by definition and Graph. measureId is reused by resolution, measurement and series; summary by read.
- Graph is used by Engine and resolve; resolve by Engine/lockfile; lockfile/diff are public harness serialization and comparison surfaces. No internal caller is needed for these intentional harness entry points.
- ed25519Signer/KeyRing are harness trust setup. attest is public runner infrastructure; admit is used by measure. measure/quantities are used by submit and observe.
- signRecord/verifyRecord/verifyChain are used by Engine and chain verification. validateWrite is shared by both stores. MemoryStore/GitStore implement the harness store contract.
- claimProblem is reused in claim updates and submit; claim/checkpoint/release, check/submit/observe, read, series, signals and judge are delegated by Engine. openOverrides is reused in submit, read and signals. reviewState is used by read.
- relevantRecords/analyze are used by series; agreement by signals. Engine is the public coordinator. canonical/hash/refComponent/timestamp have multiple concept consumers; Queue is consumed by Engine.
- No implementation module has no caller/reason. No diagnostic-message parsing was found. Identity/ref namespace checks implement specified contracts. Callback source text in measureId/canonical represents definition identity; closure changes remain an explicit author-version responsibility, rather than inferred behavior from exception text.
- The small repeated retained-input extraction at submit.ts:138–139 and :180–185 is a concrete essential-code blemish. No exhaustive clone detector was used.

## Per-operation cost and retained state

Let H be chain history, D newly appended records, G/E graph goals/edges, F snapshot files, P selected points, and J judgment rows. This is source-derived growth analysis, not measured latency.

| Public operation | Cost driver and assessment |
|---|---|
| goal/agent/attest/signing | Definition/payload size; no history. KeyRing verifies against keys bound to one identity. |
| Graph/resolve/lockfile/diff | Graph traversal and inherited rules. ancestors recursively revisits shared paths before Set insertion, so repeated DAG paths can add work; serving scans all goals and traverses ancestors for each. Resolution is recomputed on each call. |
| MemoryStore head/claim/input/write | Map lookups plus updated records/inputs; append index avoids full-chain scan. candidate clones full base/current snapshots and inspects file keys, so cost follows F rather than only patch size. |
| GitStore head/claim/input/write | Ref/blob subprocess work per requested update/input. Append preparation reads only the old tip's record, then one update-ref transaction. Unreachable prepared objects may remain after failure but are not admitted inputs. |
| records/history | Memory records(after) uses a hash-to-position index; Git walks only new commits until after, reading one boundary record. Engine verifies only D signatures, then concatenates and clones all H records even when D=0. The expensive cryptography is incremental; total history retrieval is not. |
| check/submit | Full histories for request-id search and override state, graph resolution and candidate construction/measurement; retry repeats fresh work. openOverrides has nested scans plus indexOf, potentially cubic worst-case search work. Cost is not proportional to changed records alone. |
| read | Full history copy, reverse/latest/expectation scans and override discovery; graph rules and current claims. |
| claim/checkpoint/release/observe | Request verified full history and append from last tip; observe also resolves/measures. These operations pay H-copy work even when appending one record. |
| judgment | Reads own and serving chains for self-scoring and then own history again; costs grow with relevant histories and graph serving traversal. |
| series/analyze | Full relevant histories, identity scans and time sort; window smoothing; all pairwise slopes O(P²), sorted. Selected historical analysis naturally needs a sample, but it is distinct from incremental append operations. |
| signals/agreement | Repeated read/series per serving goal, multiple histories; follow-up/override/sizing scans, judgment-by-operator matching and pairs. Work grows with histories and graph, not only new events. |

Retained state inventory: Engine.verified maps goal to verified full records (trust state); MemoryStore.positions maps record hash to goal/index (incremental lookup), states/heads/chains/locks/inputs are store data; Graph goal/edge maps are in-force graph data; KeyRing keys are trust data; Queue retains one promise tail. GitStore has no separate index/cache. These are understandable structures, not opaque shortcuts, but Engine's history cache still copies the full prefix. One global queue per Engine also serializes independent goals; correctness is protected by store CAS across engines, with concurrency limited inside one engine.

Deciding excerpts: engine.ts:69 `const records = [...old, ...extension]` and :71 `return structuredClone(records)`; submit.ts:82 `histories.map(h => h.find(...requestId...))`; submit.ts:47 `records.filter(...records.some(...records.indexOf(l) > records.indexOf(r)...))`. In contrast, git-store.ts:51 stops when `record.hash === after`, and :85 reads only the previous tip during append. The improvement is real, but common operations still meet the rubric's score1 description.

## Test faithfulness

The source tags name all105 non-pilot acceptance entries, and the trusted runner reports them passing. The compilation fixture includes five meaningful negative examples and is actually run by goal.unit#typed-facets. inputs.attested#replay now invokes measure with retrieved inputs, avoiding the previous replay-by-request-id loophole.

The one-append tag at test/engine.test.mjs:62 changes `previous` on an already signed record, then merely expects rejection. stores.ts:62–65 checks its content hash before the duplicate update check at :68–70, so that tag can pass without exercising valid duplicate detection. Another tag, git.truth#updates at test line124, does use valid duplicates on real Git, and independent C08 passes both stores. This is a tag-faithfulness gap, not an implementation duplicate-append failure.

Other bounded tags omit conditions such as units/default identities (series#measure-only), full derived revision isolation (series#judge-revisions), own plus governed histories (series#workspace-less), total extension cost (records#verify-on-read), and multi-target atomic rollback (submit#one-write). Independent cases fill some of those holes but do not change what the candidate's own tagged test demonstrates. No full mutation campaign ran.

# Every actual tagged test — iteration 13

Source inspection of all 105 tagged tests in frozen test/engine.test.mjs. Each row names its detecting assertion and remaining condition limits. No mutation test or pinned judge ran. Passing title attribution is not full behavioral proof.

| Line / acceptance entry | Assertion and limitation |
|---|---|
| 19 — `goal.unit#owner` | Invalid owner classes throw; all three accountable classes accepted. Bounded identity strings. |
| 20 — `goal.unit#facets` | Combined goal retains hold, target and judge. Does not demonstrate that every governed submit gates. |
| 21 — `goal.unit#acceptance` | Bad entry key and empty entry throw. Duplicate literal keys not represented; no duplicate-key type fixture. |
| 22 — `goal.unit#demonstrated` | No-entry demonstrated throws; one missing entry returns value1 and rejects through trusted runner. Extraneous/duplicate passed names partial. |
| 23 — `goal.unit#lifecycle` | Missing review and malformed time throw; finished allowed. Waiting/blocked/stopped and event/evidence lifecycle combinations absent. |
| 24 — `goal.unit#mechanical-gate` | Hold without measure throws. Judgment rejection elsewhere; approval positive absent here. |
| 25 — `goal.unit#judgment-provenance` | Both judgment namespaces refuse through goal and raw resolution. Direct negative regression check. |
| 26 — `goal.unit#defaults` | Explicit owner wins and review inherits. Default chaining/override review not checked. |
| 27 — `goal.unit#ref-ids` | Six invalid ref component examples throw. Bounded git ref grammar. |
| 28 — `goal.unit#hold-first` | Summary starts HOLD before target; statement-only text exact. Combined judge ordering absent. |
| 29 — `goal.unit#due` | Due, overdue, event and evidence state strings checked. Public grouped listing not exercised. |
| 30 — `graph#acyclic` | Serves self-cycle, governs two-cycle and missing reference refuse; cross-kind accepted. Longer cycles and goal-name diagnostics partial. |
| 31 — `graph#authority` | Loose child refuses naming policy/work; open parent permits3. Strict child binding tested elsewhere; max direction absent. |
| 32 — `graph#choice-fixed` | Fixed changed choice refuses naming both; open permits child choice. Multiple inherited choice conflicts partial. |
| 33 — `graph#same-measure` | Different versions retain2 rules; same identity merges1. Units/definition differences absent here. |
| 34 — `graph#lockfile` | Lock stable and changed; diff identifies loosened goal. Persistence/adoption of agrestic.lock and removed-rule diffs absent. |
| 35 — `submit#measures-candidate` | Landed head equals evidence candidate, moved from base, verdict pass. Union of transitive holds partial. |
| 36 — `submit#rejected` | Failed measure rejects, records reject and binding block, head unchanged. Claim/input state not checked. |
| 37 — `submit#request-id` | Rejected request repeat deep-equals prior and chain length1. Successful and multi-target retries absent here. |
| 38 — `inputs.attested#bound` | Evidence for base yields unknown and no land. Head/claims/input retention unchanged not asserted. |
| 39 — `inputs.attested#attesters` | Actor, accountable person and unrelated person ordinary attestations unknown. Positive runner elsewhere; own approval tested elsewhere. |
| 40 — `inputs.attested#unknown` | Tampered payload and missing input unknown. Signature-only/unknown-key cases partial. |
| 41 — `inputs.attested#approver-policy` | Runner/other cannot approve via forged payload identity; designated owner can land. Multiple authorized people partial. |
| 42 — `inputs.attested#replay` | Retrieves recorded input and calls measure directly, deep-equals original result. Genuine remeasurement unlike iteration12; persistent reopen absent. |
| 43 — `submit#check-preview` | Preview leaves history/head unchanged and equals submit results/blocks/eligibility. Expired override/claim scenarios absent in this tag. |
| 44 — `submit#carry` | Stale evidence unknown, fresh carried candidate lands both files. Genuine merge-conflict record absent here. |
| 45 — `submit#one-write` | Store false exhausts retries; head/records/input unchanged. No claim or multiple target records, actual Git failure absent. |
| 46 — `submit#multi-goal` | Two-target union lands; heads equal and each chain verifies. Shared request ID equality, rejection/replay/rollback absent here. |
| 47 — `records#trust-ring` | Invalid accountable classes reject with empty records. Engine class and unchanged head/input/claims absent. |
| 48 — `records#chain-verified` | Reverse, duplicate, altered and missing-prefix chains refuse. Individual signature corruption and tail truncation partial. |
| 49 — `records#verify-on-read` | Injected changed record hash makes read reject. Extension-only total cost and nonextending valid tip absent. |
| 50 — `records#certified` | Certified -> stale on tightened definition -> certified after observe. Bounded unchanged-head lifecycle. |
| 51 — `claims#lock` | First wins, second loses with chain length unchanged. Git/parallel contenders not tested here. |
| 52 — `claims#checkpoints` | Wrong holder checkpoint refuses; holder progress retained. Expired checkpoint tested elsewhere. |
| 53 — `claims#release` | Live nonholder release refuses; expired nonholder releases and checkpoint remains. CAS changed-ref race absent. |
| 54 — `claims#completes` | Scoped passing land removes claim. Atomic failure/ref protection absent here. |
| 55 — `claims#must-hold` | Absent/other/expired scopes yield corresponding blocks. Rejection record and unchanged head not asserted. |
| 56 — `claims#ref-scopes` | Slash scope refuses and history remains empty. Claim/head/input state and other ref grammar partial. |
| 57 — `submit#break-glass` | Person override lands failed result, records override, repair owner, default72h, overridden state. Agent refusal/exact hold mismatch absent here. |
| 58 — `submit#repair-only` | Expired override freezes ordinary submit; repair lands and clears. Failing repair and observe clearance absent here. |
| 59 — `submit#no-second-bypass` | Second bypass refuses with repair-only block. Head/claim/input unchanged not asserted. |
| 60 — `submit#serves-in-force` | Unknown serves rejects and records empty. Pre-adoption repair accepted elsewhere; head unchanged not asserted. |
| 61 — `submit#expectation` | Expectation becomes next review, observe restores file review. No-expectation absence unasserted. |
| 62 — `git.truth#one-append` | Throw plus unchanged head/count, but changes previous without re-signing: invalid record hash fails before duplicate validation. Does not establish valid duplicate append rejection or same-tip competition. |
| 63 — `series#unknown-band` | Six successes on different heads keep band/proposal null. Other reactive signals not checked. |
| 64 — `series#measure-only` | Current v2 has empty trajectory; explicit v1 has1. No unit revisions, unrelated measure or judgment; no value/derived-output assertion. |
| 65 — `series#trends` | Linear slope1, [1,1] interval, null forecast. Robust outliers, zero-crossing flatness and positive-width forecasts absent. |
| 66 — `series#ratchet` | Full window with late bad point has no proposal; sustained values propose min8; judge analysis null. Max direction and no mutation partial. |
| 67 — `judges#identity` | Absent/wrong revision/wrong judge refuse; exact revision accepted. Empty revision and unchanged-state assertion absent. |
| 68 — `judges#snapshot` | Changing goal statement leaves recorded original statement. Criteria/acceptance edits and persisted reload absent. |
| 69 — `judges#no-self-scoring` | Agent author cannot score own directly serving land. Transitive/secondary-target and operator versions absent here. |
| 70 — `git.truth#git-store` | Real Git land moves ref, working file stays base, chain verifies, input retained and read certified. Reopen/transaction failure elsewhere. |
| 71 — `submit#retry-concurrent` | Actual concurrent head movement forces2 attempts, stale evidence unknown, one rejection, competing head preserved. Record-only retry/exhaustion absent here. |
| 72 — `claims#serialized` | Store changes claim holder/token during write; submit rejects, replacement retained, head unchanged. Full release/reacquire and OS race absent. |
| 73 — `claims#expiry-boundary` | Clock advances inside write after authorization; land succeeds. Pre-authorization inclusive boundary elsewhere. |
| 74 — `claims#expiry` | At expiry checkpoint refuses, check refuses with expired reason, history unchanged. Actual submit post-expiry not asserted here. |
| 75 — `submit#queue` | Concurrent same-engine submissions land/reject in order; conflict and request order checked. Per-goal independence/multiple engine queues absent. |
| 76 — `submit#no-self-grading` | Patch weakening goal-file text still fails old hold. Does not exercise actual reloading of landed changed goal definitions. |
| 77 — `submit#repairs-unblocked` | Passing hold lands below target with gap4. Repair workflow and health-signal blocking absence partial. |
| 78 — `records#states` | Uncertified then failing observe state checked. Overridden elsewhere; mixed state precedence absent. |
| 79 — `records#reject-blocks` | Claim block recorded and repeat returns same blocks. Other non-measure blocks absent. |
| 80 — `series#noise` | Same-head observe spread gives band1. Declared band, multi-remeasure and identity contamination absent here. |
| 81 — `series#views` | Reject excluded from values[8,10], velocity2 and gap0. Smoothing/window and min/max direction partial. |
| 82 — `series#workspace-less` | Workspace-less policy sees one governed land. Multiple workspaces, own observations/judgments, unrelated exclusion absent here. |
| 83 — `series#judge-revisions` | Ambiguous judge revisions refuse; explicit selections[1]/[5]. Derived fields, noise and calibration revision isolation absent here. |
| 84 — `judges#evaluation` | Off-scale score rejects and history empty. Exact subject and rationale retention valid case elsewhere. |
| 85 — `judges#agreement` | Judge agreement .5 and operator0 on matched subject. Tolerance boundary, cross-goal/revision contamination absent here. |
| 86 — `signals#stalled` | One point below target is stalled. Flat multi-point/negative velocity positive gap boundaries partial. |
| 87 — `signals#friction` | Land/reject counts, .5 rate and block count checked. Open override count/oldest age absent. |
| 88 — `signals#follow-up` | Due expectation makes overdue and one follow-up; observe removes follow-up. Restored overdue flag not asserted. |
| 89 — `signals#drift` | Falling two judge scores with passing hold and recordless statement-only sibling gives drift. Later failing observe suppression absent. |
| 90 — `signals#rollup` | Transitive root includes stalled descendant. Other rollup classes absent. |
| 91 — `build.tests#names-entries` | Every statically matched test title resolves to goal entry. Does not inspect assertions or runtime-generated titles. |
| 92 — `git.truth#candidate` | Real Git carry deterministic twice; both files retained and HEAD unchanged. Explicit clock perturbation absent. |
| 93 — `git.truth#write` | Memory same-head writes one winner; failed head comparison prevents claim creation. Git/full record/input atomicity absent here. |
| 94 — `goal.unit#workspace` | Submit changes main, unrelated workspace unchanged. Bounded workspace ownership. |
| 95 — `goal.unit#measure-kinds` | Quantity/check/approval kinds accepted; mismatched threshold/target rejected. Check/approval no-series contract not exercised. |
| 96 — `goal.unit#measure-identity` | Identity stable on copy and changes with version/unit/input. Purity and required author version bump not enforceable by this test. |
| 97 — `goal.unit#verdicts` | Pass/fail/unknown results and unknown no-land checked. Bounded quantity path. |
| 98 — `goal.unit#harness-classifies` | Trusted ordinary input mentioning AI remains mechanical and lands. Direct payload classification noninterference. |
| 99 — `goal.unit#typed-facets` | Compiles five @ts-expect-error facet negatives and valid cases; runtime quantity-choice and missing criteria refuse. Choice type erased at runtime. |
| 100 — `goal.unit#binding-goal` | Inherited result/block names policy; tighter child binds child. Equal inherited bound and multi-parent imposition partial. |
| 101 — `graph#edges` | Serves supplies feedback relation without obligations; governedBy adds rule. Transitive relation tested elsewhere. |
| 102 — `graph#policy` | Root governs middle governs child, resolved child rule names root. Ordinary policy/no-handshake path checked. |
| 103 — `graph#resolution` | Reversed input ordering still resolves strictest transitive child6. Multiple inherited identity ordering partial. |
| 104 — `graph#conflicts` | Unsatisfiable min8/max4 refuses naming both. Choice conflicts tested separately. |
| 105 — `submit#side-calls` | Claim/checkpoint/observe kinds and valid chain checked. Judgment signed side call elsewhere. |
| 106 — `records#shape` | Required field presence, first previous null and accountable person checked. Every field value/all kinds/every quantity not independently checked. |
| 107 — `records#signing` | Actor and engine signatures verify under right keys, wrong actor key fails. Key rotation/session behavior absent. |
| 108 — `records#audit` | Stored chain alone retains actor/accountable/goal/lock/rationale. Bounded audit record. |
| 109 — `inputs.attested#no-substitute` | Runner/other cannot replace approval owner despite payload signer. Positive owner tested elsewhere. |
| 110 — `claims#names` | Claim goal/scope/estimate/expectation retained; malformed claim rejects. Invalid reason/expiry classes partial. |
| 111 — `signals#sizing` | Completed estimate3/2h/not-expired plus unfinished expiry true. Reused scope and release/checkpoint timing partial. |
| 112 — `signals#calibration` | Matched judge/operator produces agreement1 in signals. Operator/operator agreement absent. |
| 113 — `judges#definition` | Shared judge reference, distinct criteria and empty model refusal. Whether model identifier truly pinned is harness-owned. |
| 114 — `judges#scoped` | Other-goal operator with same subject does not enter calibration; selected judge score stays5. Other-subject and revision contamination partial. |
| 115 — `judges#runner` | Trusted runner judgment records actor/kind/judge and verifies. Agent missing judge identity refusal absent here. |
| 116 — `judges#operators` | Operator score references judge record; initial judge score remains5. Invalid corroboration and independent no-reference judgments partial. |
| 117 — `git.truth#memory-store` | Memory merge preserves both changes, conflict refuses with snapshot unchanged. Atomicity and signature integrity demonstrated elsewhere. |
| 118 — `git.truth#inputs-kept` | Land and rejection inputs retained and land input deep-equals admitted input. Atomic failed write elsewhere. |
| 120 — `build.tests#one-entry` | Local classifier rejects two/unknown tags and ignores failed test. Does not assert actual suite titles have at most one tag, though current titles do. |
| 121 — `build.tests#behavior` | Invalid serves refuses and leaves head/history unchanged. One representative behavior, not proof every tagged test meaningful. |
| 123 — `git.truth#record-refs` | Real Git multiple targets get distinct record refs. Busy independent goal contention absent. |
| 124 — `git.truth#updates` | Real Git wrong claim CAS refuses, successful land releases; valid duplicate append batch rejects unchanged records. No same-tip competition here. |
| 125 — `build.tests#real-git` | Actual repository, observe record is commit, certification passes. Useful real Git smoke, no failure/reopen. |
