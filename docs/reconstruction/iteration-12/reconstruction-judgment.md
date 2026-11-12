# Independent reconstruction judgment — iteration 12

The frozen candidate passes all 41 bounded independent semantic cases: C01–C23, R01–R04 and the 14 frozen extras. Two evaluator runs and a fresh archive reproduction agree. It does not satisfy the complete reconstruction goals: the trusted mechanical harness fails 10 demonstrated-entry holds, with 36 missing named acceptance tests, and source inspection finds common operations growing with full history (code.cost 1/5). Passing probes are not evidence of operational pilot completion.

## Evidence and classification

| Finding | Status | Grounding and evidence |
|---|---|---|
| Candidate frozen C/R suite | Pass, bounded | 27/27 in probe-results.json and probe-reproduction.json; actual public C12/C14 store interleavings included. |
| Candidate extras | Pass, bounded | 14/14 in extra-probe-results.json and extra-reproduction.json, including actual Git transaction failure X20 and Git reopen X22. |
| Original comparison | 39 pass, 2 fail, reproduced | Original X10 loses target-only quantity results; X11 consequently has no stalled/rollup signal. Expected behavior comes from goal.unit facets, records shape, series and signals, never from candidate output. |
| Demonstrated-entry holds | Fail | measurement.json: 6/16 holds pass, 10 fail; 36 entries missing. Strict typecheck, 67 tests, package surface, runtime dependencies and headless checks pass. Original baseline passes 16/16. |
| Common operation cost | Inspection shortfall | records.ts:42–44 checks full cached prefixes; git-store.ts:23–29 and :39 walks history; submit.ts:46/:121 scans overrides/idempotence. Explicit code.cost intent is unmet. No benchmark or executable correctness failure is inferred from this source evidence. |
| Test faithfulness | Evaluator 3/5 | Most tests detect their condition, but many are partial. inputs.attested#replay reuses request id and can return prior outcome without replaying evidence; git.truth#one-append uses an invalid record hash before duplicate validation. Full tagged audit in quality-rubrics.md. |
| Operational pilots | Untested | No multiweek observe/gate/harness/learning/judge deployment or independent interrupted-run production recovery. |

## Required hard scenarios

C12 injects real public claim release/reclaim immediately before candidate store CAS, preserving the replacement holder and rejecting stale submit; it also checks expiry before evaluation and a commit after earlier authorization. C14 injects actual competing public workspace head and signed observation writes; stale candidate evidence becomes unknown, record-only retry remeasures, and repeated CAS refusal returns bounded explicit conflict without writes. These are in-memory deterministic interleavings, not Git process races.

X20 uses a real Git repository, a live claim and attested candidate evidence. After a passing preview, the evaluator creates refs/records/main.lock. A PATH wrapper delegates unchanged calls to /usr/bin/git and captures actual update-ref error text. All refs, records, claim and queried attempted input remain unchanged; removing the lock allows a fresh request to land. Unreachable loose objects are not admitted input state. Multi-target Git failure, process crash and disk exhaustion are untested.

X21 retains and explicitly selects three version/unit identities ([2], [20], [200]) with three simultaneous inherited obligations. Candidate default selection resolves the current goal's complete identity via measureId and yields [200]; this is valid and does not pool units. Original default yields [20,200], mixing version2 items and seconds despite explicit selectors isolating them. goal.unit#measure-identity clearly includes input/version/unit, while series' default selector behavior is not specified. Thus the original default is a semantic hazard with an API-contract ambiguity, separately reported rather than changing cycle12 frozen assertions. An outcome-only clarification requiring one identity, explicit separation or refusal of ambiguity would resolve this without prescribing implementation. No later-cycle assertion or clarification applies retroactively here.

X22 includes two governed workspaces, unrelated C, own signed observe and own judgment, with real Git reopen. Both adapters use an own observe with results=[] identically. The case demonstrates retrieval of own record and governed quantity/judgment selection; it does not demonstrate a quantity-bearing workspace-less engine.observe call (both APIs require workspace).

X23 refuses absent/unknown/agent/runner/engine accountability with unchanged state, accepts a registered person with retained identity, and repeats representative refusal against real Git.

## Integrity and limits

plan.md predates any candidate source/report read. Adapters use public exported APIs; evaluator source tests and fixtures are never imported. The new candidate has synchronous stores, so candidate-race-adapter.mjs uses synchronous wrappers; original-race translation remains unchanged. API translations account for clock, accountable, appends, record id and proposal names, preserving the frozen semantics. Early API adapter crashes were corrected before recording final outcomes; no candidate source, goal or assertion was repaired.

reproduce.sh runs the archived sources, trusted harness and all frozen cases; reproduction-summary.json reports matching results and no source changes. evaluation-integrity.json records archive, goals and frozen assertion identities. Separate quality scores are evaluator judgments, not pinned-model judge records. Coverage and explicit untested acceptance conditions are in coverage-by-goal.md. No aggregate completeness percentage or implementation similarity claim is warranted.
