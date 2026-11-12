# Independent reconstruction judgment — iteration 11

The frozen reconstruction passes every executed stable and additional bounded semantic case. It fixes the iteration10 linear-forecast and statement-only drift failures and demonstrates the clarified judge-series ratchet behavior. It also retains target-only quantities and reports their stalled trajectory, where the original baseline still fails. This is **not convergence**: the trusted harness fails ten demonstrated-entry holds (52 acceptance entries lack named passing tests), source inspection shows an explicit incremental-cost shortfall, and operational pilot requirements remain untested.

The candidate archive SHA-256 is `b6520d749fe24366a91376754113f0fa4136d11f5dc724f5ca28292edebd4cce`. Builder and evaluator were separate agents under instruction-only shared-filesystem isolation. plan.md was written before candidate inspection. No candidate repair or goal editing occurred. Source files and supplied goal bundle remain unchanged; independent fresh archive reproduction agrees (reproduction-summary.json, source_changes empty).

## Evidence and interpretation

- Stable C01–C23/R01–R04: all 27 pass for candidate and original. Cases are bounded, not proofs of whole goals. C12/C14 are now executed independently on both implementations: real competing MemoryStore head/record writes, live claim release/reclaim, authorization expiry boundaries, and bounded CAS exhaustion. They do not establish OS process-level race behavior.
- Additional X01(revised11), X10–X16/X18–X23: candidate all 14 pass; original X10/X11 fail, remaining 12 pass. Repeated logs/results and a separate orchestrator archive reproduction agree.
- Trusted mechanical results: candidate 49 passing tagged tests, strict typecheck/build/public surface/package/runtime dependencies pass; ten acceptance-demonstration holds fail. Original passes all 16 mechanical holds. Named tests and independent probe evidence are different instruments: neither passing test counts nor raw probe counts are a completeness metric.
- Quality rubrics are independent evaluator judgments only (quality-rubrics.md). The pinned judge did not run. Common candidate reads and append preparation traverse full chains; the code.cost requirement is already explicit and remains unmet by inspection. No new algorithm prescription is warranted.

## Important new bounded cases

**X20 real Git rollback.** A valid scoped submit with fresh attested quantity219 is previewed successfully. An actual `refs/records/main.lock` file is then created. Candidate calls real Git update-ref transactions four times and receives lock failures; it returns retryable conflict. The evaluator's PATH tracing wrapper forwards each call unchanged to `/usr/bin/git` and captures its actual stderr; it does not simulate failure or modify candidate source. Every ref, the public record chain, live claim and queried input hash are unchanged; after removing the lock a new request succeeds. The original throws bounded contention after three actual Git failures and likewise rolls back/succeeds. These observations are in extra-probe-results.json/original-extra-results.json and raw logs. Limits: one target, one active claim, one attempted admitted input, no disk exhaustion/process crash, no simultaneous unrelated input writer; unreachable loose objects are not admitted truth.

**X21 measure identities.** Engine-produced values2,20,200 under version1/items, version2/items, version2/seconds remain separately selectable, their identities persist in records, and three inherited identities yield three obligations on both implementations. Candidate default series uses the current goal's full identity and returns [200]. Original input-name-only default returns [20,200] across incompatible units; its explicit version/unit selector returns [200]. The explicit-selector pass does not erase that baseline risk: a default presented as one measure silently pools units, in tension with goal.unit#measure-identity and series “per measure.” Goals do not prescribe omitted-unit selection/defaults. Classify the default API contract as ambiguous and the observed pooling as a baseline hazard; a follow-up clarification may require unambiguous selection or separate series, without mandating a particular signature. Candidate has no demonstrated pooling in this scenario. Limits: memory plus engine reload/recreation, no Git reopen for this case, no default older-revision API compatibility assumption. Provenance is the candidate's publicly computed full-identity hash, not evaluator-invented version fields.

**X22 workspace-less governed history.** G's series includes distinct A/B values [2,3], excludes unrelated C999, and independently selects own judgment [4], in memory and after real Git reopen. An own observation record is independently retrievable. Both engines' observe call requires a workspace, so the own observation uses public signing and atomic store append, contains no quantity result, and is explicitly not evidence of workspace-less Engine.observe support. No adapter filters returned trajectory points. Candidate's inclusion of observe quantities in trajectories is a valid design difference from original's landed-only selector; it is not scored as failure.

**X23 accountability.** Agent submit with absent person, unknown person, agent, runner or engine accountability refuses without changing records/head; registered op:owner succeeds and its identity is retained. Unknown-person rejection also preserves every real Git ref. This is bounded submit-path evidence; every side-call/accountability combination was not run.

## Adapter corrections and repeatability

No frozen C/R or additional assertion changed. The additional runtime was frozen in shared-suite/suite-manifest.json before candidate exposure. API glue varies by implementation; candidate imports dist public entry, original imports source public entry. Historical test files were read only for quality review and never imported into probes.

X22 baseline-only development initially inserted a numerical own observe7 even though its oracle [2,3] names the governed lands and separately asks own observation availability. Original's landed-only series hid that extra value; candidate validly includes observe quantities. Corrected both adapters to an own observation with no quantity result, preserving the case's required independent own record/judgment check and avoiding an accidental requirement to exclude observations. Both originals and candidate were rerun with the identical correction; no failure was attributed to that design difference. This is documented evaluator scenario correction, not a candidate fix or weakened goal.

Candidate C14 initially attempted an observe on the same engine while its submit queue was held, leaving an unsettled await. The independent writer now uses a second public Engine on the same store. The case passes on both. C12/C14 translation lives in race-adapter.mjs; their semantic assertions in shared-suite/suite.mjs are unchanged. These probes execute memory race boundaries rather than claiming an unavailable serialized-lock hook.

## Gap classification

| Finding | Classification | Next action |
|---|---|---|
| Candidate 52 undemonstrated acceptance entries | Clear existing demonstrated-test requirement not fulfilled | Record coverage failure; do not weaken holds or equate it with 52 absent features. |
| Full history fetch/compare/append scans | Clear code.cost requirement ignored, inspection evidence | Keep goal unchanged; no need to prescribe an index/algorithm. |
| Original target-only quantity and stall omissions X10/X11 | Reproduced baseline defect | Keep intended behavior; candidate passes. |
| Original name-only unit pooling | Default-selector contract ambiguity plus observed baseline hazard | Preserve explicit identity requirement; distinguish API selection semantics from required separation. |
| X22 own observe API cannot target no-workspace goal | Unsupported engine-call surface; history selection tested via public store | Do not claim full workspace-less observation journey. |
| Pilot phases and multiweek outcomes | Untested operational requirements | Require real pilot evidence; library probes cannot manufacture it. |
| X01 revised11, X18, X19 | Clarified/previous implementation gaps demonstrated closed | Retain unchanged acceptance semantics in next cycle; no convergence claim until fresh unchanged replay and remaining obligations addressed. |

## Case-level comparison

“Previous” is the same ID from iteration10 where available; X01 is explicitly revised11 and is not counted as a like-for-like pass movement. New IDs have no previous result. Every pass is bounded by its observation and coverage notes; source quality evidence stays separate.

| Case | Goals | Candidate | Original | Previous candidate | Evidence |
|---|---|---|---|---|---|
| C01 | goal.unit, inputs.attested | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C02 | goal.unit | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C03 | inputs.attested | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C04 | records | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C05 | graph | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C06 | graph | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C07 | inputs.attested, submit | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C08 | git.truth | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C09 | submit, records | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C10 | submit, git.truth | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C11 | claims | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C12 | claims | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C13 | submit | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C14 | submit | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C15 | submit, claims | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C16 | submit | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C17 | judges | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C18 | series | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C19 | records, submit | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C20 | records, api.surface | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C21 | series | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C22 | judges, series | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| C23 | judges | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| R01 | judges, series | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| R02 | judges, series | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| R03 | judges, series | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| R04 | git.truth, judges, series | pass | pass | pass | probe-results.json; matching raw/reproduction log |
| X01 | series, judges | pass | pass | revised11; previous ambiguous | extra-probe-results.json; matching raw/reproduction log |
| X10 | goal.unit, records, series | pass | fail | pass | extra-probe-results.json; matching raw/reproduction log |
| X11 | signals | pass | fail | pass | extra-probe-results.json; matching raw/reproduction log |
| X12 | signals, submit | pass | pass | pass | extra-probe-results.json; matching raw/reproduction log |
| X13 | signals | pass | pass | pass | extra-probe-results.json; matching raw/reproduction log |
| X14 | signals | pass | pass | pass | extra-probe-results.json; matching raw/reproduction log |
| X15 | signals | pass | pass | pass | extra-probe-results.json; matching raw/reproduction log |
| X16 | goal.unit | pass | pass | pass | extra-probe-results.json; matching raw/reproduction log |
| X18 | series | pass | pass | fail | extra-probe-results.json; matching raw/reproduction log |
| X19 | signals | pass | pass | fail | extra-probe-results.json; matching raw/reproduction log |
| X20 | git.truth, submit | pass | pass | new | extra-probe-results.json; matching raw/reproduction log |
| X21 | series, goal.unit, records | pass | pass | new | extra-probe-results.json; matching raw/reproduction log |
| X22 | series | pass | pass | new | extra-probe-results.json; matching raw/reproduction log |
| X23 | records | pass | pass | new | extra-probe-results.json; matching raw/reproduction log |

Reproduce with `./reproduce.sh` from this iteration directory; see evaluation-reproduce.md for probe-only commands and limits.
