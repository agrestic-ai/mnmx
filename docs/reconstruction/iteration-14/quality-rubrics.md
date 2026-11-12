# Independent quality judgments

These are evaluator judgments against the bundled rubrics, **not runs of the pinned judge**. Behavioral pass counts do not substitute for these judgments. Candidate references are paths inside reconstruction.tar.gz (SHA256 d971629f24b8c7ec59585c853bd1878037659b5068f6971efc61c76e0230fd14).

| Quality | Score | Basis |
|---|---:|---|
| code.narrative | 4/5 | Explicit reading order carries through all concepts. Some shared record structures introduce claims/override/judgment shapes before those operational modules explain them. |
| code.focus | 5/5 | Each module has one concept or explicit helper role; the 79-line engine coordinates. Largest module goal.ts221 lines handles goal schema/type/validation as one idea. |
| code.fidelity | 5/5 | All13 stated concepts map to named modules; queue/signing/store-write explicitly name their helper role. |
| code.essential | 4/5 | Goal cloning policy is duplicated in resolution/read; convenience public exports are justified but their external callers cannot be enumerated locally. No discovered dead concept module or behavior parsed from error text. |
| code.cost | 4/5 | Incremental Reader projection and append store paths avoid prefix copying in measured warm operations. Several retained projections duplicate historical indexes and replay scans all goals; required changes/output drivers remain explicit. All four sizes on both stores pass; v2 whole-operation counts are in cost-complete-results.json. |
| tests.faithful | 3/5 | Most tagged fixtures test related behavior, and 27 mutations falsify the intended clause and hit its named assertion, but8 observable clause faults survive their named tests. Additional clauses remain inspection-only; no exhaustive claim. |

## Narrative, focus and fidelity by module

`src/index.ts: 1–9` states the reading order, ending with “engine composes these concepts without implementing their policies again.” Runtime re-exports follow that order. The following table records each module’s role, dependencies and the one notable reading-order limitation. Full exports/reference inventory is source-quality-inventory.json.

| Module | Role and reading prerequisites |
|---|---|
| goal.ts | Goal facets, lifecycle, measures and runtime/type validation; no local runtime dependency. |
| signing.ts | Canonical JSON/hash and identity-bound signatures; Node crypto. Header names records and inputs as consumers before their definitions. |
| graph.ts | Governance/serves graph, stricter rules, lockfile; goal/signing already introduced. |
| inputs.ts | Independent exact-subject admission; goal/signing already introduced. |
| measurement.ts | Three-way measurement; graph rules, inputs, goal types already introduced. |
| records.ts | Dual-signed ledger body; measurement/goal/signing known. Also declares ClaimData, Override and Judgment before operational modules. |
| stores.ts | CAS interface, file/claim state; record/input/signing types known. |
| store-write.ts | Shared batch preflight helper; goal/record/signing/store known; header states validation role. |
| memory-store.ts | In-memory files and atomic write; shared validation/store contracts known. |
| git-store.ts | Git objects/refs/transactions; same contracts; Node child process. |
| read.ts | Verified projections and current public view; records/store/graph known. The projections include expectations, judgments, requests and actor/subject history before operations explain their updates. |
| submit.ts | Candidate evaluation and transaction; introduced concepts assembled into one write; public Action/Context used by later modules. |
| claims.ts | Claim lifecycle and checkpoints; submit shared authorization/body helpers. |
| observe.ts | Recheck unchanged subject; submit/measurement/record helpers. |
| judges.ts | Score admission, provenance and agreement; submit/record helpers; agreement is cohesive judge feedback. |
| series.ts | Identity selection and conservative historical analysis; goal/record/graph known. |
| signals.ts | Feedback and serves rollup; read/series/judges known. |
| queue.ts | Target-set serialization helper; header names submission/side-call users. |
| engine.ts | Public harness coordinator; named concept modules, queue. |

The largest coordinating operation is submit.ts201 lines; graph traversal remains graph.ts, storage in stores, queueing in queue.ts, and presentation in read.ts. No misplaced operational function was found. Code-fidelity mapping is direct: goal; graph; inputs; measurement; records/signing; stores/memory-store/git-store/store-write; claims; submit/observe; read; series; signals; judges; engine. Public helper `loosenings` has legitimate harness use even though the core engine does not call it.

## Essentialness evidence

`src/graph.ts: 18` and `src/read.ts: 110` both construct a structured clone excluding callback-bearing measure, then separately clone the approval list. This is duplicated ownership/copy policy. `src/memory-store.ts: 4` imports verifyRecord without using it (shared store-write performs verification); GitStore imports canonical/hash/verifyRecord and uses them. The extra memory import is a minor dead binding, not a dead module. Reader.latest and Reader.count are assigned at read.ts: 42/44 but not read by package consumers; they are unnecessary bookkeeping.

Canonical encoding is shared (`src/signing.ts: 3–16`); measure identity is shared (`src/graph.ts: 11`); signature/batch validation is shared (`src/records.ts: 79–85`, `src/store-write.ts: 7–41`). No reconstruction of outcome types from error-message text was found. Identity namespace prefixes (`op:`, `runner:`, `agent:`) implement the explicit public identity contract, not an accidental string parser.

## Cost structure and retained state

`src/read.ts: 33` requests only `store.suffix(id, state.tip)`; lines 34–39 verify the suffix before projection updates. Lines 40–80 update current indexes incrementally. `src/memory-store.ts: 94–113` copies only incoming records/claims/inputs after comparisons. `src/git-store.ts: 68–85` decodes the current anchor and suffix; that anchor overhead is constant. Git command internals, object database compression and OS scheduling are outside JavaScript counters; count comparisons make no wall-clock complexity claim for Git itself.

Retained derived structures and invalidation:

- Resolution.parents/obligations/lock: definition-owned graph indexes built on construction; new engine resolves reloads. Necessary to avoid re-resolving holds per submit.
- Reader.states per goal: verified tip plus latest/current certificates, certificates by subject, request outcomes, unresolved overrides, expectation state, judgment list, landing actor sets, friction counters. Rebuilt from signed truth; K05–K07 compare cold/reopen/external/reload/nonextension paths. Certificates by subject and requests permit constant relevant lookup; unresolved overrides grow with currently relevant exceptions. Judgment and landing actor history serve scoped analytics/self-score checks. The duplicate latest/certificate/certificates structures remain readable but retain more summaries than a minimal current-only view.
- MemoryStore maps: authoritative in-memory fixture state, not hidden caches over Git. GitStore has no persistent cache; refs/record-objects/input hashes are authoritative lookup references.
- Queue.tails: transient pending-operation dependencies, removed after release (queue.ts: 17–22).

Cold verification is linear in supplied chain records. Explicit history is linear in output; series/relevantHistory retrieves selected governing histories, sorts points and fits only the configured recent window. Signals intentionally asks for history and has history-dependent costs. Current read copies only returned certificate/current claims/overrides. Replay scans goals and retrieves fixed request outputs; preview/submit process target rules, evidence, current claims/overrides and file changes, then validate/write new records. These are the cost drivers, not a promise that every operation is constant in graph size or requested analytics output.

## Faithfulness evidence

See test-tag-inventory.md/json for all 111 runtime tagged tests, 127 parsed goal acceptance entries (111 package, 16 external pilot), source lines, fixture/action/assertion lists, and explicit unresolved clauses. mutation-results.json records 36 executable faults: 27 credited named observable kills, 1 noncredited contract check, 8 survivors, 0 compilation/setup failures. mutation-controls.json establishes each survivor changes its intended observable result with valid baseline controls. No independent probe repairs are credited to shipped tests. The finite model does not prove arbitrary future faults will be caught.

## Public-operation cost inventory

This table is source-derived cost analysis; only the K rows marked executed have counted operation experiments. It does not silently promote inspection to measurement. Let H be retained relevant chain records, Δ the newly appended suffix, G goals/edges, R resolved obligations, E supplied evidence, C live claims, U unresolved overrides, F changed/file-state input and S explicitly requested historical samples/output.

| Public operation | Cold/reconstruction driver | Warm driver and repeated work | Evidence |
|---|---|---|---|
| goal/goal.with/agent validation | Definition size | Same definition validation/copy; no history | Inspection; runtime/type tests |
| resolve/Resolution.rules/lockfile/loosenings | G, R and definition hashes | Definition-owned indexes; lock serialization/diff proportional to selected rules | Inspection; C05/C06/X21 |
| read | H verification then current projection | Δ verification; returned certificate, C and U copied; current Git anchor/claim decoded | Executed K01/K05 |
| request replay through submit | Relevant cold goal chains | Goals searched for request; Δ per touched goal; complete returned prior target records/results copied | Executed K02, land/reject multi-target |
| check/submit evaluation | Cold touched chains plus R, E, F | Δ, relevant rules/evidence/file candidate/claims/overrides; no old prefix | Executed K03/K04 |
| claim | Cold goal projection | Current claim lookup, new signed record, CAS; no retained-prefix copy | Inspection; C11/C12 |
| checkpoint/release | Cold goal projection | Current held claim record, authority, new signed checkpoint and claim CAS | Inspection; C11/C12/X15 |
| observe | Cold goal projection | R, E, current head, Δ, one signed record | Executed K04 |
| judgment | Cold related serving-goal projections | G serving lookup, Δ, subject/actor index lookup, rubric snapshot, one signed record | Inspection; C17/R families |
| history | H verification on first access | Explicit H-record output, decoding/copying each returned record | Executed separately in K05 |
| series/standalone series | Relevant H chain verification | Explicit historical input S, selection, point sort, recent-window pairwise fit | Executed separately in K05; R/X21/X24 behavior |
| signals/rollup | Relevant H/G reconstruction | Explicit histories for sizing/friction/feedback, selected series, serving traversal; history-dependent | Inspection; X11–X15/X19 behavior |
| reviews | Cold selected goal chains | Per-goal current read: G, Δ, C/U returned internally | Inspection; shipped due-review tests |
| store.write (memory/Git) | No hidden cold index | Validate supplied appends/claims/heads/inputs, CAS, clone/encode new objects only; Git one transaction | Executed inside K04 and rollback controls |
| store.candidate | File/tree inputs | Memory copies current/base files, examines change; Git merge-tree input/tree work; no record history | Executed inside K03/K04; C13 |
| store.head/tip/claim/claims/input/record/suffix | Address/ref lookup | Direct selected object/ref; suffix Δ plus Git anchor; claims C | Counted inside measured operations; direct history uses explicit H |
| sign/hash/attest/verify/measure/series helpers | Supplied data size | Canonical traversal and signatures over explicit input; no implicit store history | Counted within K operations; source inventory |

No benchmark claims that side calls or graph construction have been exhaustively cost-tested across every input dimension. Their source-derived drivers and exercised behavior remain distinct from the executed equal-history matrix. This boundary does not excuse observed old-prefix work; the positive-control mutation demonstrates detection of exactly that regression.
