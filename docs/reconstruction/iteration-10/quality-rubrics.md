# Independent quality rubrics — iteration 10

These are evaluator judgments from the frozen source, against the bundled rubric texts. **No pinned judge model was executed.** Scores are separate from mechanical gates and behavioral probes. Source references below are archive-relative to reconstruction.tar.gz, SHA-256 `503791a97be7ad4e24233433c7d93e61b2e018bbf74b56d780047b81591b810e`.

| Rubric | Score / 5 | Main evidence |
|---|---:|---|
| tests.faithful | 3 | Most tags have relevant behavioral assertions, but several omit explicit boundaries; a tested forecast still violates its entry. |
| code.fidelity | 5 | All design concepts have findable modules; supporting modules describe their role. |
| code.narrative | 3 | Entry-point order is clear, but repeated forward references and unintroduced context weaken the reading sequence. |
| code.focus | 4 | Focused modules and small engine; analysis defaults are duplicated between engine and signals. |
| code.essential | 4 | Little evident dead code; repeated landed/measured predicates and analysis defaults are avoidable duplication. |
| code.cost | 1 | Common reads and writes rescan history; signals add quadratic scans and pairwise fitting. Builder acknowledges this limit. |

## Module inventory, fidelity and narrative

`src/index.ts:1` explicitly says “Read in this order: goal, graph, evidence, measurement, signing and records”. The subsequent exports carry each concept. This is strong structural fidelity; no concept was hidden in an unrelated utility. The following is also the focus inventory: all listed modules have a one-job header. The largest module is submit.ts, 212 source lines, and remains one submission lifecycle idea, including preview, override and observation. The engine is 80 lines and delegates traversal, storage, presentation and queueing.

| Module | Job / concept | First dependency not previously explained in stated reading order |
|---|---|---|
| goal.ts | Goals, facets, lifecycle, measure identity | canonical ref/timestamp helper, introduced only by entry header as a helper name |
| graph.ts | Edge validation and monotone resolution | canonical hashing details |
| inputs.ts | Evidence attestation/admission | Signer/KeyRing, explained later |
| measurement.ts | Measure to verdict | KeyRing, still later |
| signing.ts | Identity keys and signing | No new design concept; Node crypto is platform detail |
| records.ts | Signed record/verified chain | No new design concept |
| stores.ts | Atomic store protocol | No new design concept |
| memory-store.ts | File-state store | No new design concept |
| git-store.ts | Git store/ref transaction | Git plumbing introduced locally |
| claims.ts | Claim ownership/checkpoints/release | Context/Actor from helper not narrated before use |
| submit.ts | Check, submit, override, observe | Context shared write coordination remains implicit |
| read.ts | Certification and review projection | Context remains implicit |
| series.ts | Quantities, trends, noise, proposals | Statistical rank approximation introduced locally without explanatory narrative |
| signals.ts | Record feedback and serves rollup | agreement from judges, explained later |
| judges.ts | Judgments and agreement | Context already used but still outside export sequence |
| engine.ts | Harness coordination | Queue/Context constructors; helpers named at entry but not in its ordered exports |
| lockfile.ts | Persist resolved lock | Placed after engine despite belonging with graph/resolution |
| canonical.ts | Serialization/hash/ref/time validation | Header explicitly says shared by signing, goals and stores |
| context.ts | Shared workflow context and chain/write bridge | Header explicitly connects workflow to trust, resolution and storage |
| queue.ts | Overlapping-target FIFO barrier | Header explains independence versus overlapping work; engine caller clear |

Fidelity 5 follows the rubric's explicit allowance for a concept split over related modules. Narrative 3 reflects multiple forward dependencies, not missing concepts. Decisive source: inputs.ts:4 imports signing before its introduction, claims.ts:3 imports Context, signals.ts:9 imports agreement before judges, and index.ts:21 exports lockfile after the coordinating engine.

Focus 4: engine.ts:64–67 assembles series measurement/default analysis options while signals.ts:25–27 repeats that decision. This policy belongs naturally with series goal analysis. Otherwise no clear misplaced function was found: goal summary belongs with the goal's facets, claim authority belongs with claims, Context provides shared signing/append coordination, and submit's target/candidate/repair helpers stay on its own path.

## Tests faithful to acceptance

The inspection inventory in `test-rubric-evidence.md` lists every tagged test, its acceptance condition, location and assertion excerpt. It is evidence of inspection, not mutation testing or a proof that each entry is fully covered. The independent behavioral suite imports no candidate tests/fixtures; tests were read only afterward for this rubric.

Most tests check meaningful refusal, immutable evidence, signed outcomes, record retention or real Git behavior. Examples: engine.test.mjs:90 explicitly checks absent/other/expired claim block codes; line 103 corrupts a chain link and simulates a missing old record; line 115 checks deterministic real Git merging and actual conflicting content. Negative type fixtures are run by the package scripts, and tag checks validate known one-entry names.

Several important parts are absent:

- `series#trends`, engine.test.mjs:73, checks `assert.equal(s.forecast.length,2)`. That passes even when both timestamps are identical, contrary to series.trends. Independent X18 proves the gap.
- `series#ratchet`, line 56, tests mechanical arrays only; no signed judgment selection is covered. X01 returns a proposal from judgments, but the current bundle does not explicitly exclude nonbinding judgment proposals; that is specification ambiguity, not a test-fidelity failure. The tests do check a full-window failure and successful mechanical proposal.
- `signals#drift`, line 106, checks one direct hold plus an aspire-goal, and a later failing observe. It does not add a statement-only serving goal; X19 shows that unrelated no-hold feedback suppresses drift.
- `submit#retry-concurrent`, line 51, forces write=false and checks three retries; it does not assert fresh head/record evaluation. Independent C14 supplies that missing evidence.
- `records#shape`, line 102, checks one gated result and field presence; it does not ensure every target-only quantity is included. Independent X10 supplies that evidence in this candidate.
- `series#judge-revisions`, line 57, checks selected raw values, not smoothing/noise/forecast/calibration invariance. Independent R01–R04 provide that evidence.
- `signals#calibration`, line 107, checks judge agreement only; operator/operator comparison is not checked there, though judges#agreement and independent C22/R03 cover it.

These are several missed stated conditions, matching score 3. No claim that most tags are hollow, and no claim of mutation-tested completeness. The generic build's 105 passing tests establish execution, not coverage of all clause combinations.

## Essential structure

No large dead subsystem was found. Public goal/engine/store/signing APIs have a clear external harness reason even when only tests call an exported entry. Shared canonical hashing is actually used by inputs, records, stores and resolution; ref validation is reused by goal/claims/stores; measurement identity is reused by graph, measurement and series selection. Exported workflow functions receive Context and are called by Engine; they are not uncalled parallel implementations.

Two duplication clusters decide score 4. The landed/measured record-kind predicates are repeated in read.ts:10, series.ts:35, signals.ts:17/31/33/40/44 and submit.ts:34, rather than one typed predicate. Engine.series defaults at engine.ts:65–67 and signals quantity defaults at signals.ts:25–27 independently assemble the same analysis context. Most other exported helpers have visible callers or an explicit public-interface reason. No behavior was found reconstructed from error-message text in production. Identity prefixes and ref names are explicit domain contracts, not accidental error parsing.

This was static call-site inspection, not an exhaustive tree-shaking/dead-export analysis. Internal class methods exposed in JavaScript by TypeScript's private syntax are not counted as intentional public API.

## Cost

Score 1 is literal to the rubric: “Common operations rescan history”. It is not a penalty for a different valid implementation layout.

| Operation | What cost grows with |
|---|---|
| goal/resolve | Goal count, edges and inherited rule count; resolution is cached per Engine |
| read | Complete per-goal history copied, filtered for latest state/expectations/overrides; openOverrides scans suffixes |
| check/submit | Historical request-id scan via Context.prior, chain projection/open overrides, target rules, inputs and candidate files; repeats on CAS conflicts |
| claim/checkpoint/release/judgment | Historical prior lookup plus authority checks; judgment self-scoring scans relevant goal chains |
| series | Full selected records, sorting, window smoothing, all pair slopes (quadratic sample count) and slope sorting |
| signals | Several full-history passes; claim-to-land search and expectation suffix searches can be quadratic; descendants repeat goal projections |
| agreement | Each judge score scans operators; operator pairs quadratic within subject groups |
| stores | Memory copies candidate file states; Git work grows with changed objects/refs plus process invocations; verified-chain suffix loading is incremental |

Decisive quotations: context.ts:39 is `return this.chain(goal).find(r => r.requestId === requestId);`; series.ts:60–64 loops over every pair of points; signals.ts:40 finds a land in all records for each claim; signals.ts:44 filters a suffix for each expected outcome. `read`/`openOverrides` add history scans to common writes, not only deliberate analytics.

Caches/indexes: VerifiedChains records an authenticated prefix and verifies new suffixes (records.ts:44–72), which the incremental verification requirement needs; its returned copies still grow with full history. Resolution.rules memoizes graph results, appropriate to a fixed goal set. Queue.tails stores pending promises and removes completed barriers, necessary for FIFO overlap. MemoryStore's maps are its source of truth, not redundant accelerators. Git's refs/data/records is a content-addressed lookup index retained in Git, rebuilt from the same signed records; it does not introduce another authority. No clever optimization was found that obscures these costs. The builder report explicitly recognizes query/idempotency/override rescans and quadratic slopes; that transparency does not fulfill the strict cost aspiration.
