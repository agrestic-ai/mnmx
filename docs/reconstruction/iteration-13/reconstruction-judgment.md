# Independent reconstruction judgment — iteration 13

The frozen candidate passes all42 bounded independent cases: C01–C23/R01–R04, the14 frozen additional cases, and new effective13 X24. Fresh archive reproduction agrees. The original passes39 and reproducibly fails X10, X11 and X24. Both pass all16 trusted mechanical holds; the candidate now has105 passing acceptance tags with no missing non-pilot entries. These results establish bounded behavior and mechanical attribution, not complete reconstruction or quality convergence.

The evaluator wrote plan.md from the goals/suite before candidate source/report exposure. Original snapshot was extracted freshly. Candidate source came only from the frozen archive. No implementation, goal or assertion was edited; evaluation-integrity.json records unchanged source and assertion hashes. Isolation is instruction-based on a shared filesystem, not an enforced filesystem sandbox between agents. Adapters import public package exports and generic Node utilities, never candidate tests/fixtures.

## Results and movement

| Cases | Candidate13 | Original13 | Prior same-case evidence | Interpretation |
|---|---|---|---|---|
| C01–C23, R01–R04 | 27 pass | 27 pass | Candidate11/12 pass | Bounded core and revision persistence holds; public C12/C14 race observations executed, not placeholders. |
| X01, X12–X16, X18–X23 | 12 pass | 12 pass | Candidate11/12 pass | Signals, identity, Git rollback, governed histories and accountability scenarios hold. |
| X10 | pass | fail, reproduced | Candidate11/12 pass; baseline fail | Baseline target-only land lacks quantity; candidate records land2/observe3 and does not gate missing target evidence. |
| X11 | pass | fail, reproduced | Candidate11/12 pass; baseline fail | Baseline lacks constant-gap stall/rollup due to missing target series; candidate returns stall and transitive root. |
| X24 (new13) | pass, default[200] | fail, default[20,200], reproduced | New case; no previous status | Candidate selects current full identity. Baseline silently pools items and seconds. Explicit X21 stays pass on both. |

Detailed normalized observations and raw logs: probe-results.json/probes.log, extra-probe-results.json/extras.log, default-probe-results.json/default.log and original-prefixed counterparts. Baseline extra/default reproduction files reproduce failures. reproduction-summary.json confirms a second fresh extraction run with unchanged source. Adapters and reproduce.sh are adjacent.

## Important exercised boundaries

C12 replaces a claim through public release/reclaim at the write boundary and verifies the new holder survives; expiry before authorization rejects, while a clock crossing after authorization may commit. C14 injects a competing actual head update or signed record append through public store.write; stale evidence becomes unknown and record-only retry remeasures. Exhaustion is bounded and leaves candidate-owned state unchanged. These are memory instrumentation cases, not OS-level concurrency claims.

X20 creates a real refs/records/main.lock after preview and captures actual Git update-ref failure via a transparent tracing wrapper. Workspace/record/claim refs, records, claim and attempted input admission remain unchanged; removing the lock permits fresh success. Unreachable prepared Git objects are not authoritative admission and are not asserted to be garbage-collected. Multi-target Git rollback remains a separate untested variant.

R04 executes real Git reopen with reverse insertion/interleaved timestamps. X21 retains distinct identity provenance and exact selections [2]/[20]/[200]. X22 includes two governed workspaces and unrelated exclusion on memory/reopened Git; own observe is quantity-free and appended through public sign/store.write because both Engine.observe APIs require workspace. X23 rejects absent/unknown/nonperson accountability without mutation and accepts registered person identity, including a representative real Git negative.

X24 uses the public default selector, preserving all returned values and the candidate's actual identity/points/analysis. No adapter filters historical points or synthesizes separation. series.ts:115–124 resolves current measure identity; baseline series.ts:26–37 settles latest version but treats omitted unit as wildcard. New goals series#measure-only decide that this pooled default is a baseline defect, with no retroactive change to X21 or iteration12 results.

## Remaining gaps and classification

No candidate failure or unsupported case occurs in this frozen suite. Clear quality requirements remain incompletely met by inspection: common operations copy/scan full history (code.cost; records#verify-on-read total cost), and some tagged tests check only nearby/partial conditions (tests.faithful). These are implementation/evidence shortcomings under existing goals; adding more specification or relaxing acceptance would not fix them.

The duplicate-append tagged test at test/engine.test.mjs:62 changes previous on an already signed record, so validation rejects its hash before checking duplicate appends. Independent C08 and another genuine Git duplicate fixture pass; this is a faithfulness gap in that tag, not evidence the implementation accepts duplicates. Most of the105 tags directly assert meaningful behavior, including genuine stored-input remeasurement and five negative type fixtures. Complete per-tag audit and unchecked conditions are in quality-rubrics.md/test-tag-audit.md.

Separate evaluator rubric scores: narrative4, essential4, focus3, fidelity4, cost1, tests.faithful3. No pinned judge was run. All external pilot phase goals remain untested: no real external CI/merge queue, four-week exclusive submit path or false-block statistics, organizational resumption, adopted ratchet change or sustained judge agreement. coverage-by-goal.md records the entry-level limits.

The stronger mechanical result and stable bounded behaviors are demonstrated. Full convergence is not: the goals changed for X24 in this final cycle, no further fresh replay of the unchanged iteration13 bundle was performed, and cost/faithfulness inspection gaps plus operational pilot evidence remain. No repair or additional replay was undertaken by this evaluator.
