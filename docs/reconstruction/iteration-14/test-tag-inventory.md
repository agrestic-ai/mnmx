# Actual tagged tests and clause inventory

Runtime: 119 tests; 111 tagged tests. Source AST extracts fixtures, public operations and exact assertions; full data in test-tag-inventory.json.

No numerical completeness claim. All unmutated clauses remain inspection-only. Candidate assertion references are not blanket proof for every conjunction. Eight surviving observable faults establish failure independently of untested scope.

## series#views — series#views landed trajectories smooth values, sign improvement and compute target gap

test/analytics.test.js: 9; runtime pass.
Views: trajectory (values on landed heads in time order, smoothed over a window), velocity (change per week, signed so improvement is positive) and gap (distance to a target). Rejected submits are excluded from trajectories.

- series#views: 1: Views: trajectory (values on landed heads in time order, smoothed over a window), velocity (change per week, signed so improvement is positive) and gap (distance to a target). — inspection-only; causal coverage not established for this full clause
- series#views: 2: Rejected submits are excluded from trajectories. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 13, test/analytics.test.js: 14, test/analytics.test.js: 15, test/analytics.test.js: 16, test/analytics.test.js: 18
Causal: not executed

## series#noise — series#noise repeated unchanged states establish spread or declared band

test/analytics.test.js: 20; runtime pass.
Every quantity has a noise band: the spread of its value when re-measured on an unchanged state, or the band its measure declares.

- series#noise: 1: Every quantity has a noise band: the spread of its value when re-measured on an unchanged state, or the band its measure declares. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 22, test/analytics.test.js: 23
Causal: not executed

## series#unknown-band — series#unknown-band repeated successful lands cannot ratchet without a band

test/analytics.test.js: 25; runtime pass.
The band is unknown until the measure declares one or a head has been re-measured, and while it is unknown nothing reacts: no ratchet proposal, however many lands clear the bound.

- series#unknown-band: 1: The band is unknown until the measure declares one or a head has been re-measured, and while it is unknown nothing reacts: no ratchet proposal, however many lands clear the bound. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 27, test/analytics.test.js: 28
Causal: declared-unknown-band detected-observable

## series#trends — series#trends robust confidence intervals make crossing-zero fits flat and never give a single-date ETA

test/analytics.test.js: 30; runtime pass.
Trends are robust fits with a confidence interval; a slope whose interval includes zero is flat. Forecasts are ranges of dates or nothing; a single-date ETA is never shown. Equal forecast endpoints are a single-date ETA, even when represented as a pair; return no forecast when a nonzero-width range cannot be justified.

- series#trends: 1: Trends are robust fits with a confidence interval; a slope whose interval includes zero is flat. — inspection-only; causal coverage not established for this full clause
- series#trends: 2: Forecasts are ranges of dates or nothing; a single-date ETA is never shown. — inspection-only; causal coverage not established for this full clause
- series#trends: 3: Equal forecast endpoints are a single-date ETA, even when represented as a pair; return no forecast when a nonzero-width range cannot be justified. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 32, test/analytics.test.js: 33, test/analytics.test.js: 35, test/analytics.test.js: 37, test/analytics.test.js: 38
Causal: declared-eta-point detected-observable

## series#ratchet — series#ratchet whole final window must clear the band and judgment selections cannot propose

test/analytics.test.js: 40; runtime pass.
When the smoothed value has stayed stricter than a hold's bound by more than the band for the whole window, not a prefix of it, a proposal moves the bound toward the target, to the smoothed value minus the band. A proposal changes nothing until a person lands it. Ratchet proposals use only the mechanical measure that defines the hold; judgment-selected series never propose changes to mechanical holds.

- series#ratchet: 1: When the smoothed value has stayed stricter than a hold's bound by more than the band for the whole window, not a prefix of it, a proposal moves the bound toward the target, to the smoothed value minus the band. — inspection-only; causal coverage not established for this full clause
- series#ratchet: 2: A proposal changes nothing until a person lands it. — inspection-only; causal coverage not established for this full clause
- series#ratchet: 3: Ratchet proposals use only the mechanical measure that defines the hold; judgment-selected series never propose changes to mechanical holds. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 41, test/analytics.test.js: 42, test/analytics.test.js: 44
Causal: declared-whole-window detected-observable

## series#measure-only — series#measure-only default resolves current full identity and excludes other versions units measures and judgments

test/analytics.test.js: 46; runtime pass.
A measure's series reads only that measure's results: other measures on the same records and judgment records do not enter it. When a caller omits version or unit selection, the public view resolves the current complete measure identity, returns explicitly separated series, or refuses an ambiguous request; it never silently pools incompatible versions or units into one trajectory or analysis.

- series#measure-only: 1: A measure's series reads only that measure's results: other measures on the same records and judgment records do not enter it. — inspection-only; causal coverage not established for this full clause
- series#measure-only: 2: When a caller omits version or unit selection, the public view resolves the current complete measure identity, returns explicitly separated series, or refuses an ambiguous request; it never silently pools incompatible versions or units into one trajectory or analysis. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 49, test/analytics.test.js: 50, test/analytics.test.js: 51
Causal: declared-measure-identity detected-observable

## series#judge-revisions — series#judge-revisions ambiguous revisions refuse rather than pool smoothing and noise

test/analytics.test.js: 53; runtime pass.
A judge's identity includes its definition revision, so series, smoothing, noise, trends, forecasts and calibration never pool scores from two revisions of one judge.

- series#judge-revisions: 1: judge identity includes revision — inspection-only; causal coverage not established for this full clause
- series#judge-revisions: 2: series revision separation — inspection-only; causal coverage not established for this full clause
- series#judge-revisions: 3: smoothing revision separation — inspection-only; causal coverage not established for this full clause
- series#judge-revisions: 4: noise revision separation — inspection-only; causal coverage not established for this full clause
- series#judge-revisions: 5: trend revision separation — inspection-only; causal coverage not established for this full clause
- series#judge-revisions: 6: forecast revision separation — inspection-only; causal coverage not established for this full clause
- series#judge-revisions: 7: calibration revision separation — inspection-only; causal coverage not established for this full clause

Checked: Ambiguous revisions refuse; selected revision has two points and band1.
Gap: No tagged calibration/trend/forecast assertion. Calibration revision pooling survives although separate judges#agreement test would detect it; only named tag matters.
Assertions: test/analytics.test.js: 55, test/analytics.test.js: 57, test/analytics.test.js: 58
Causal: declared-revision-pooling noncredited-contract-check; revision-selection detected-observable; calibration-revisions survived

## series#workspace-less — series#workspace-less reads governed workspace measurements and own judgments

test/analytics.test.js: 60; runtime pass.
A goal without a workspace reads its own records, judgments included, together with the records of the workspaces it governs, where its bound was measured.

- series#workspace-less: 1: workspace-less goal own records — inspection-only; causal coverage not established for this full clause
- series#workspace-less: 2: workspace-less goal own judgments — inspection-only; causal coverage not established for this full clause
- series#workspace-less: 3: governed workspace measured-bound records — inspection-only; causal coverage not established for this full clause
- series#workspace-less: 4: unrelated workspace exclusion — inspection-only; causal coverage not established for this full clause

Checked: One governed-workspace measure value appears.
Gap: No own judgment or own observation fixture. Removing own records from governed aggregation survives; independent X22 control loses own judgment.
Assertions: test/analytics.test.js: 64
Causal: workspace-own-judgments survived

## judges#definition — judges#definition reusable judge has pinned model and goals own separate criteria

test/analytics.test.js: 72; runtime pass.
A judge has a stable id, a pinned model and an evaluation prompt, and multiple goals may reference the same judge. Each judged goal owns its criteria: a rubric prompt and a scoring scale.

- judges#definition: 1: A judge has a stable id, a pinned model and an evaluation prompt, and multiple goals may reference the same judge. — inspection-only; causal coverage not established for this full clause
- judges#definition: 2: Each judged goal owns its criteria: a rubric prompt and a scoring scale. — inspection-only; causal coverage not established for this full clause

Checked: Same judge object reused; criteria differ; missing criteria refuses.
Gap: Pinned-model and evaluation-prompt presence/validity refusal boundaries not directly asserted.
Assertions: test/analytics.test.js: 74, test/analytics.test.js: 75, test/analytics.test.js: 76
Causal: not executed

## judges#evaluation — judges#evaluation exact subject scale and rationale are required

test/analytics.test.js: 78; runtime pass.
A judgment names the exact head it judged, a score on the goal's own scale (any other score is refused) and the rationale behind it.

- judges#evaluation: 1: exact subject stored — inspection-only; causal coverage not established for this full clause
- judges#evaluation: 2: allowed score stored — inspection-only; causal coverage not established for this full clause
- judges#evaluation: 3: out-of-scale score refused — inspection-only; causal coverage not established for this full clause
- judges#evaluation: 4: rationale stored — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 82, test/analytics.test.js: 83, test/analytics.test.js: 86, test/analytics.test.js: 87
Causal: declared-score-scale detected-observable

## judges#identity — judges#identity judge id and supplied pinned revision are checked

test/analytics.test.js: 89; runtime pass.
A judge's identity is its id and definition revision, supplied by the harness; a judgment naming another judge, or no revision, is refused.

- judges#identity: 1: judge id and revision identity — inspection-only; causal coverage not established for this full clause
- judges#identity: 2: another judge refused — inspection-only; causal coverage not established for this full clause
- judges#identity: 3: missing revision refused — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 94, test/analytics.test.js: 95
Causal: not executed

## judges#snapshot — judges#snapshot changing goal definitions cannot relabel old score snapshots

test/analytics.test.js: 97; runtime pass.
Each judgment keeps the goal's statement, acceptance entries and criteria as they stood when it was made, so a later edit to the goal never relabels an old score.

- judges#snapshot: 1: historical statement snapshot — inspection-only; causal coverage not established for this full clause
- judges#snapshot: 2: historical acceptance snapshot — inspection-only; causal coverage not established for this full clause
- judges#snapshot: 3: historical criteria snapshot — inspection-only; causal coverage not established for this full clause
- judges#snapshot: 4: later definition edits cannot relabel old score — inspection-only; causal coverage not established for this full clause

Checked: Statement and criteria scale retained after mutating goal object.
Gap: No acceptance entry snapshot assertion. Removing acceptance from snapshot survives; independent valid judgment loses its entry.
Assertions: test/analytics.test.js: 102, test/analytics.test.js: 103
Causal: snapshot-acceptance survived

## judges#no-self-scoring — judges#no-self-scoring transitive landing actor cannot be judge runner or operator

test/analytics.test.js: 105; runtime pass.
Whoever landed the judged head (its land record lives on the chain of a goal that serves the aspire-goal, transitively) may not record a judgment of it, as judge runner or as operator.

- judges#no-self-scoring: 1: Whoever landed the judged head (its land record lives on the chain of a goal that serves the aspire-goal, transitively) may not record a judgment of it, as judge runner or as operator. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 116, test/analytics.test.js: 117, test/analytics.test.js: 118
Causal: declared-self-score detected-observable

## judges#operators — judges#operators operator scores are new records and can reference judge without editing it

test/analytics.test.js: 121; runtime pass.
Operators record their own judgments as ordinary records under their own identity, which may name the judge record they corroborate or dispute, and never edit the judge's score.

- judges#operators: 1: Operators record their own judgments as ordinary records under their own identity, which may name the judge record they corroborate or dispute, and never edit the judge's score. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 124, test/analytics.test.js: 125, test/analytics.test.js: 126
Causal: not executed

## judges#agreement — judges#agreement comparisons stay within goal subject and revision, with operator pairs separate

test/analytics.test.js: 128; runtime pass.
Agreement is computed per judge from scores on the same goal and subject: the share of operator scores within tolerance of the judge's, and the share of operator pairs within tolerance of each other.

- judges#agreement: 1: Agreement is computed per judge from scores on the same goal and subject: the share of operator scores within tolerance of the judge's, and the share of operator pairs within tolerance of each other. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 131, test/analytics.test.js: 132, test/analytics.test.js: 133, test/analytics.test.js: 134
Causal: not executed

## signals#drift — signals#drift statement-only serving goal with no record does not suppress falling judged scores

test/analytics.test.js: 136; runtime pass.
Drift: an aspire-goal's judge scores are falling while every hold that serves it passes on its latest land, override or observe. A serving goal with no hold imposes no passing-record prerequisite: adding a statement-only serving goal, even one with no records, does not suppress otherwise valid drift.

- signals#drift: 1: Drift: an aspire-goal's judge scores are falling while every hold that serves it passes on its latest land, override or observe. — inspection-only; causal coverage not established for this full clause
- signals#drift: 2: A serving goal with no hold imposes no passing-record prerequisite: adding a statement-only serving goal, even one with no records, does not suppress otherwise valid drift. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 143, test/analytics.test.js: 145
Causal: declared-drift-statement detected-observable

## signals#stalled — signals#stalled open target gap with flat velocity is stalled

test/analytics.test.js: 147; runtime pass.
Stalled: a goal's gap to its target is still open while its velocity is flat or negative.

- signals#stalled: 1: Stalled: a goal's gap to its target is still open while its velocity is flat or negative. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 153
Causal: not executed

## signals#friction — signals#friction counts lands rejections blockers and age of open override

test/analytics.test.js: 155; runtime pass.
Friction: lands and rejections, the rejection rate, how often each hold blocked work, and open overrides with the age of the oldest.

- signals#friction: 1: Friction: lands and rejections, the rejection rate, how often each hold blocked work, and open overrides with the age of the oldest. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 162, test/analytics.test.js: 163, test/analytics.test.js: 164, test/analytics.test.js: 165, test/analytics.test.js: 166
Causal: not executed

## signals#sizing — signals#sizing pairs estimate with hours until scoped land and records expired unfinished claims

test/analytics.test.js: 168; runtime pass.
Sizing: each claim's estimate beside the hours to its land, and whether it expired unfinished.

- signals#sizing: 1: Sizing: each claim's estimate beside the hours to its land, and whether it expired unfinished. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 176, test/analytics.test.js: 177, test/analytics.test.js: 178, test/analytics.test.js: 179
Causal: not executed

## signals#follow-up — signals#follow-up overdue expectation clears on observe

test/analytics.test.js: 181; runtime pass.
Follow-up: an overdue review, and lands whose expected outcome came due with no observe after it.

- signals#follow-up: 1: Follow-up: an overdue review, and lands whose expected outcome came due with no observe after it. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 186, test/analytics.test.js: 188
Causal: declared-review-expiry detected-observable

## signals#rollup — signals#rollup a statement parent sees transitive failing and overdue children

test/analytics.test.js: 190; runtime pass.
A goal reports which goals serving it, directly or transitively, are stalled, drifting, overdue, failing on their latest land, override or observe, or carrying an open override, so a goal with no measure of its own still sees the state of the work done for it.

- signals#rollup: 1: transitive stalled rollup — inspection-only; causal coverage not established for this full clause
- signals#rollup: 2: transitive drifting rollup — inspection-only; causal coverage not established for this full clause
- signals#rollup: 3: transitive overdue rollup — inspection-only; causal coverage not established for this full clause
- signals#rollup: 4: transitive latest-state failing rollup — inspection-only; causal coverage not established for this full clause
- signals#rollup: 5: transitive open-override rollup — inspection-only; causal coverage not established for this full clause
- signals#rollup: 6: statement-only parent sees serving work — inspection-only; causal coverage not established for this full clause

Checked: Transitive failing child appears.
Gap: No stalled/drifting/overdue/open-override transitive assertions in this tag; independent X11/X14 cover some behavior.
Assertions: test/analytics.test.js: 193
Causal: not executed

## goal.unit#due — goal.unit#due due timed reviews and event/evidence reviews are separately queryable

test/analytics.test.js: 195; runtime pass.
Due and overdue timed reviews are queryable, and reviews waiting on an event or evidence are listed apart, so a standing goal needs no constantly running agent.

- goal.unit#due: 1: Due and overdue timed reviews are queryable, and reviews waiting on an event or evidence are listed apart, so a standing goal needs no constantly running agent. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/analytics.test.js: 197
Causal: not executed

## claims#names — claims#names reservation records goal scope estimate and expected observation

test/claims.test.js: 6; runtime pass.
A claim names the goal it serves, its scope, an estimate and the observation it expects to change.

- claims#names: 1: A claim names the goal it serves, its scope, an estimate and the observation it expects to change. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/claims.test.js: 9, test/claims.test.js: 10
Causal: not executed

## claims#lock — claims#lock first claimant wins and loser writes nothing

test/claims.test.js: 12; runtime pass.
A claim is a lock: the first claimant holds it. In git it is a ref under refs/claims/<goal>/<scope> that fails to create if it exists, and a claim that cannot be won writes nothing to the store.

- claims#lock: 1: A claim is a lock: the first claimant holds it. — inspection-only; causal coverage not established for this full clause
- claims#lock: 2: In git it is a ref under refs/claims/<goal>/<scope> that fails to create if it exists, and a claim that cannot be won writes nothing to the store. — inspection-only; causal coverage not established for this full clause

Checked: One memory claimant wins; loser rejects with unchanged tip/holder.
Gap: Actual Git create-ref contention not part of this tag; store tests separately exercise claims.
Assertions: test/claims.test.js: 16, test/claims.test.js: 17, test/claims.test.js: 18
Causal: not executed

## claims#checkpoints — claims#checkpoints only a live holder checkpoints resumable progress

test/claims.test.js: 20; runtime pass.
Checkpoints record progress so another run can resume without the first conversation. Only the holder of a live claim may checkpoint it.

- claims#checkpoints: 1: Checkpoints record progress so another run can resume without the first conversation. — inspection-only; causal coverage not established for this full clause
- claims#checkpoints: 2: Only the holder of a live claim may checkpoint it. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/claims.test.js: 25, test/claims.test.js: 27, test/claims.test.js: 28, test/claims.test.js: 30, test/claims.test.js: 31
Causal: not executed

## claims#release — claims#release holder releases while others may release expired claims preserving checkpoints

test/claims.test.js: 33; runtime pass.
The holder may release a claim and anyone may release an expired one, keeping its checkpoints; release deletes the ref with a check that it has not changed. Nothing from an unfinished claim lands.

- claims#release: 1: live holder can release — inspection-only; causal coverage not established for this full clause
- claims#release: 2: other live actor refused — inspection-only; causal coverage not established for this full clause
- claims#release: 3: any actor can release expired — inspection-only; causal coverage not established for this full clause
- claims#release: 4: checkpoints retained — inspection-only; causal coverage not established for this full clause
- claims#release: 5: ref delete checks unchanged claim — inspection-only; causal coverage not established for this full clause
- claims#release: 6: unfinished work never lands — inspection-only; causal coverage not established for this full clause

Checked: Other actor cannot release live claim; can release expired; head/checkpoint retained.
Gap: Live holder release only untagged supporting test; this tag does not exercise that positive clause.
Assertions: test/claims.test.js: 38, test/claims.test.js: 39, test/claims.test.js: 42, test/claims.test.js: 43, test/claims.test.js: 44
Causal: not executed

## claims#completes — claims#completes landing with claim scope releases the claim atomically

test/claims.test.js: 46; runtime pass.
A land that names its claim's scope completes the claim and releases it.

- claims#completes: 1: A land that names its claim's scope completes the claim and releases it. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/claims.test.js: 49, test/claims.test.js: 50
Causal: declared-claim-completion detected-observable

## claims#must-hold — claims#must-hold absent expired and other holders yield distinct recorded rejections

test/claims.test.js: 52; runtime pass.
A submit that names a scope must hold that claim: held by another actor, expired, or absent is a recorded rejection saying which.

- claims#must-hold: 1: A submit that names a scope must hold that claim: held by another actor, expired, or absent is a recorded rejection saying which. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/claims.test.js: 60, test/claims.test.js: 61, test/claims.test.js: 62
Causal: declared-claim-holder detected-observable

## claims#expiry — claims#expiry expiry boundary refuses checkpoint and land until release and reclaim

test/claims.test.js: 65; runtime pass.
At or after expiry a claim no longer authorizes checkpoints or lands, even while its ref exists; the actor releases it and claims again.

- claims#expiry: 1: At or after expiry a claim no longer authorizes checkpoints or lands, even while its ref exists; the actor releases it and claims again. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/claims.test.js: 69, test/claims.test.js: 70, test/claims.test.js: 73
Causal: not executed

## claims#serialized — claims#serialized releasing and taking a claim during evaluation never completes another holder

test/claims.test.js: 75; runtime pass.
A claim is checked in the same write that lands the work under it, so a claim released and taken by another actor while a submit is measuring is never completed by that submit.

- claims#serialized: 1: A claim is checked in the same write that lands the work under it, so a claim released and taken by another actor while a submit is measuring is never completed by that submit. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/claims.test.js: 93, test/claims.test.js: 94, test/claims.test.js: 95, test/claims.test.js: 96
Causal: not executed

## claims#expiry-boundary — claims#expiry-boundary authorization before expiry can commit after it

test/claims.test.js: 98; runtime pass.
A land authorized before its claim expires may commit after; a land authorized after expiry is rejected.

- claims#expiry-boundary: 1: A land authorized before its claim expires may commit after; a land authorized after expiry is rejected. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/claims.test.js: 107, test/claims.test.js: 112, test/claims.test.js: 113
Causal: declared-claim-expiry detected-observable

## claims#ref-scopes — claims#ref-scopes slashes are refused before any record or ref

test/claims.test.js: 115; runtime pass.
Claim scopes are single git ref components, with no slash, refused otherwise before anything is written.

- claims#ref-scopes: 1: Claim scopes are single git ref components, with no slash, refused otherwise before anything is written. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/claims.test.js: 117, test/claims.test.js: 118, test/claims.test.js: 119, test/claims.test.js: 120
Causal: not executed

## code.cost#incremental — code.cost#incremental warmed reads replay preview and writes do not traverse retained prefixes

test/cost.test.js: 58; runtime pass.
After initial verification with unchanged definitions, current-state reads, request replay, preview and single-record writes process new or currently relevant data without rescanning or copying the accumulated verified prefix merely to recover current state.

- code.cost#incremental: 1: After initial verification with unchanged definitions, current-state reads, request replay, preview and single-record writes process new or currently relevant data without rescanning or copying the accumulated verified prefix merely to recover current state. — inspection-only; causal coverage not established for this full clause

Checked: Memory history10/100/1000 warm reads/replay/preview/write: retrieval/traversal bounds and exact count equality.
Gap: Shipped instrumentation omits native Map/array iteration/copies and inactive projections. Independent K matrix expands instrumentation; does not repair named test.
Assertions: test/cost.test.js: 72, test/cost.test.js: 73, test/cost.test.js: 82
Causal: not executed

## code.cost#accounting — code.cost#accounting retrieval traversal decoding copying signing and serialization counts are retained with equal outputs

test/cost.test.js: 84; runtime pass.
Cost evidence counts retrieval, decoding, verification, traversal, copying and serialization across increasing retained histories with equal current state, changes and outputs. Cold reconstruction, explicitly requested full-history output and selected historical analytics are accounted for separately according to their actual input and output sizes.

- code.cost#accounting: 1: Cost evidence counts retrieval, decoding, verification, traversal, copying and serialization across increasing retained histories with equal current state, changes and outputs. — inspection-only; causal coverage not established for this full clause
- code.cost#accounting: 2: Cold reconstruction, explicitly requested full-history output and selected historical analytics are accounted for separately according to their actual input and output sizes. — inspection-only; causal coverage not established for this full clause

Checked: Three samples, operation keys, copied record and signature counters nonzero.
Gap: This tag only checks existing in-process counter structure, not every whole-operation traversal/copy category; no independent causal mutant run.
Assertions: test/cost.test.js: 85, test/cost.test.js: 87, test/cost.test.js: 88, test/cost.test.js: 89
Causal: not executed

## code.cost#rebuildable — code.cost#rebuildable cold verification and external suffix append agree with warmed state

test/cost.test.js: 94; runtime pass.
Any derived state remains subordinate to signed Git truth: reopening or rebuilding, external appends and definition reloads preserve correct results, and a nonextending verified chain is still refused. Improvements do not hide invalidation or make the code harder to read.

- code.cost#rebuildable: 1: Any derived state remains subordinate to signed Git truth: reopening or rebuilding, external appends and definition reloads preserve correct results, and a nonextending verified chain is still refused. — inspection-only; causal coverage not established for this full clause
- code.cost#rebuildable: 2: Improvements do not hide invalidation or make the code harder to read. — inspection-only; causal coverage not established for this full clause

Checked: Memory cold/current view equality, external suffix counts and cold signature counts.
Gap: No actual Git reopen, reload or nonextension in this tag. Untagged Git test and independent K cover behavior separately.
Assertions: test/cost.test.js: 100, test/cost.test.js: 105, test/cost.test.js: 106, test/cost.test.js: 109, test/cost.test.js: 110, test/cost.test.js: 111
Causal: not executed

## tests.faithful#clauses — tests.faithful#clauses inventory identifies requirements fixtures and exact detecting assertions

test/faithfulness.test.js: 7; runtime pass.
Each actual tagged test identifies the stated clauses of its entry and the executed assertions that detect their violation, including required refusals, boundaries and unchanged authoritative state. A nearby behavior or a title alone is not demonstration.

- tests.faithful#clauses: 1: Each actual tagged test identifies the stated clauses of its entry and the executed assertions that detect their violation, including required refusals, boundaries and unchanged authoritative state. — inspection-only; causal coverage not established for this full clause
- tests.faithful#clauses: 2: A nearby behavior or a title alone is not demonstration. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/faithfulness.test.js: 9, test/faithfulness.test.js: 11, test/faithfulness.test.js: 12, test/faithfulness.test.js: 13, test/faithfulness.test.js: 16
Causal: not executed

## tests.faithful#valid-refusals — tests.faithful#valid-refusals duplicate append negative has valid signatures pointers and a positive control

test/faithfulness.test.js: 19; runtime pass.
Negative fixtures satisfy independent prerequisites and have a valid positive control, so an earlier unrelated rejection cannot masquerade as testing the named condition.

- tests.faithful#valid-refusals: 1: Negative fixtures satisfy independent prerequisites and have a valid positive control, so an earlier unrelated rejection cannot masquerade as testing the named condition. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/faithfulness.test.js: 25, test/faithfulness.test.js: 26, test/faithfulness.test.js: 27, test/faithfulness.test.js: 28, test/faithfulness.test.js: 29
Causal: not executed

## tests.faithful#causal-evidence — tests.faithful#causal-evidence executable isolated faults fail the named unchanged shipped tests

test/faithfulness.test.js: 31; runtime pass.
Isolated targeted mutations with unchanged shipped tests demonstrate that the named tests detect the relevant observable violations. Compilation/setup failures, unrelated guards and failures only in other tests do not count. The clause inventory, executed fault model and unsupported or equivalent mutations are explicit; finite testing is not claimed as exhaustive proof.

- tests.faithful#causal-evidence: 1: Isolated targeted mutations with unchanged shipped tests demonstrate that the named tests detect the relevant observable violations. — inspection-only; causal coverage not established for this full clause
- tests.faithful#causal-evidence: 2: Compilation/setup failures, unrelated guards and failures only in other tests do not count. — inspection-only; causal coverage not established for this full clause
- tests.faithful#causal-evidence: 3: The clause inventory, executed fault model and unsupported or equivalent mutations are explicit; finite testing is not claimed as exhaustive proof. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/faithfulness.test.js: 33, test/faithfulness.test.js: 35, test/faithfulness.test.js: 36, test/faithfulness.test.js: 37, test/faithfulness.test.js: 39, test/faithfulness.test.js: 41, test/faithfulness.test.js: 42, test/faithfulness.test.js: 43
Causal: not executed

## goal.unit#owner — goal.unit#owner accountable owners and refused identities

test/goals.test.js: 5; runtime pass.
The owner is accountable: a person (op:), or a team or role (team:, role:) that decides by a process of its own. An agent, a runner, an engine or a bare name cannot own a goal, and is refused when the goal is defined.

- goal.unit#owner: 1: The owner is accountable: a person (op:), or a team or role (team:, role:) that decides by a process of its own. — inspection-only; causal coverage not established for this full clause
- goal.unit#owner: 2: An agent, a runner, an engine or a bare name cannot own a goal, and is refused when the goal is defined. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 7, test/goals.test.js: 9
Causal: declared-owner detected-observable

## goal.unit#facets — goal.unit#facets all three facets coexist

test/goals.test.js: 11; runtime pass.
The facets are hold (a bound on a mechanical measure; gates every submit it governs), target (a number on a quantity's scale, tracked over time) and judge (a reusable evaluator, with criteria and a scale this goal owns; guides review). One goal may carry all three.

- goal.unit#facets: 1: The facets are hold (a bound on a mechanical measure; gates every submit it governs), target (a number on a quantity's scale, tracked over time) and judge (a reusable evaluator, with criteria and a scale this goal owns; guides review). — inspection-only; causal coverage not established for this full clause
- goal.unit#facets: 2: One goal may carry all three. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 13
Causal: not executed

## goal.unit#acceptance — goal.unit#acceptance accepts distinct atomic entries and rejects malformed or empty

test/goals.test.js: 15; runtime pass.
A goal may list acceptance entries, each keyed by an id unique within the goal (lowercase words joined by hyphens) and each one condition of its statement that can be checked on its own. An entry id that is not one, an empty entry or one listed twice is refused.

- goal.unit#acceptance: 1: A goal may list acceptance entries, each keyed by an id unique within the goal (lowercase words joined by hyphens) and each one condition of its statement that can be checked on its own. — inspection-only; causal coverage not established for this full clause
- goal.unit#acceptance: 2: An entry id that is not one, an empty entry or one listed twice is refused. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 16, test/goals.test.js: 17, test/goals.test.js: 19
Causal: not executed

## goal.unit#demonstrated — goal.unit#demonstrated binds entry deficit to the goal

test/goals.test.js: 21; runtime pass.
A goal may hold on the demonstrated measure, which goal builds from the goal's own entries and refuses on a goal with none. Its input, attested per goal by a trusted runner, lists the entries passing tests demonstrate, and its value is how many entries remain. Entries gate only through such a hold.

- goal.unit#demonstrated: 1: A goal may hold on the demonstrated measure, which goal builds from the goal's own entries and refuses on a goal with none. — inspection-only; causal coverage not established for this full clause
- goal.unit#demonstrated: 2: Its input, attested per goal by a trusted runner, lists the entries passing tests demonstrate, and its value is how many entries remain. — inspection-only; causal coverage not established for this full clause
- goal.unit#demonstrated: 3: Entries gate only through such a hold. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 23, test/goals.test.js: 24, test/goals.test.js: 25, test/goals.test.js: 26
Causal: not executed

## goal.unit#lifecycle — goal.unit#lifecycle reviews are required for live states and timestamps validated

test/goals.test.js: 28; runtime pass.
Every live goal has a lifecycle state (active, waiting, blocked, finished, stopped) separate from how well it is doing, and every active, waiting or blocked goal has a next review: a time, an event, or new evidence. A time that is not a timestamp is refused.

- goal.unit#lifecycle: 1: Every live goal has a lifecycle state (active, waiting, blocked, finished, stopped) separate from how well it is doing, and every active, waiting or blocked goal has a next review: a time, an event, or new evidence. — inspection-only; causal coverage not established for this full clause
- goal.unit#lifecycle: 2: A time that is not a timestamp is refused. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 30, test/goals.test.js: 31, test/goals.test.js: 34, test/goals.test.js: 35
Causal: declared-lifecycle detected-observable

## goal.unit#measure-kinds — goal.unit#measure-kinds quantity, choice and approval bounds are distinct

test/goals.test.js: 37; runtime pass.
Measures are quantities (a number; bounds are min/max thresholds; they get series), checks (pass/fail with a reason; the bound is a fixed choice; no series) or a named person's approval (the bound is simply required).

- goal.unit#measure-kinds: 1: Measures are quantities (a number; bounds are min/max thresholds; they get series), checks (pass/fail with a reason; the bound is a fixed choice; no series) or a named person's approval (the bound is simply required). — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 39, test/goals.test.js: 41
Causal: not executed

## goal.unit#mechanical-gate — goal.unit#mechanical-gate no hold without mechanical measure

test/goals.test.js: 43; runtime pass.
Only mechanical measures gate: a hold with no measure, or on a judgment, is refused; a named person's approval is mechanical.

- goal.unit#mechanical-gate: 1: Only mechanical measures gate: a hold with no measure, or on a judgment, is refused; a named person's approval is mechanical. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 44, test/goals.test.js: 45
Causal: not executed

## goal.unit#judgment-provenance — goal.unit#judgment-provenance namespaces cannot be disguised with a callback

test/goals.test.js: 47; runtime pass.
Inputs under the judge: and judgment: namespaces are judgments whatever callback reads them, so a hold on such a measure is refused when the goal is defined, and again at resolution for a goal built without goal.

- goal.unit#judgment-provenance: 1: Inputs under the judge: and judgment: namespaces are judgments whatever callback reads them, so a hold on such a measure is refused when the goal is defined, and again at resolution for a goal built without goal. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 49, test/goals.test.js: 50
Causal: declared-judgment-namespace detected-observable

## goal.unit#defaults — goal.unit#defaults local values beat shared fields

test/goals.test.js: 53; runtime pass.
A set of goal files shares fields such as the owner and next review through goal.with(defaults), which returns a goal function for that set; a goal's own value wins over the default.

- goal.unit#defaults: 1: A set of goal files shares fields such as the owner and next review through goal.with(defaults), which returns a goal function for that set; a goal's own value wins over the default. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 55, test/goals.test.js: 56
Causal: not executed

## goal.unit#hold-first — goal.unit#hold-first summary leads with hold and names statement-only goals

test/goals.test.js: 58; runtime pass.
A goal's one-line summary, which read returns, leads with its hold in capitals, before its target and judge, and says when the goal is a statement only.

- goal.unit#hold-first: 1: A goal's one-line summary, which read returns, leads with its hold in capitals, before its target and judge, and says when the goal is a statement only. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 59, test/goals.test.js: 60
Causal: not executed

## goal.unit#ref-ids — goal.unit#ref-ids refuses invalid git ref components

test/goals.test.js: 62; runtime pass.
Goal ids are single git ref components, with no slash, since they name refs and one goal's ref must never be a directory of another's; an id that is not one is refused when the goal is defined.

- goal.unit#ref-ids: 1: Goal ids are single git ref components, with no slash, since they name refs and one goal's ref must never be a directory of another's; an id that is not one is refused when the goal is defined. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 64, test/goals.test.js: 65
Causal: not executed

## graph#edges — graph#edges governs applies downward and serves only explains intent

test/goals.test.js: 68; runtime pass.
serves points up and answers why: feedback flows along it. governs points down and answers where: obligations flow along it.

- graph#edges: 1: serves points up and answers why: feedback flows along it. governs points down and answers where: obligations flow along it. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 71, test/goals.test.js: 72, test/goals.test.js: 73
Causal: not executed

## graph#acyclic — graph#acyclic cycles name goals and independent opposite edges pass

test/goals.test.js: 75; runtime pass.
Each edge kind must be acyclic on its own: self-links and longer serves cycles or governs cycles are rejected with the involved goals named, and so is an edge to a goal that does not exist. Oppositely directed edges of different kinds are not by themselves a cycle in either relation.

- graph#acyclic: 1: serves self-cycle refused — inspection-only; causal coverage not established for this full clause
- graph#acyclic: 2: serves long-cycle refused — inspection-only; causal coverage not established for this full clause
- graph#acyclic: 3: governs self-cycle refused — inspection-only; causal coverage not established for this full clause
- graph#acyclic: 4: governs long-cycle refused — inspection-only; causal coverage not established for this full clause
- graph#acyclic: 5: cycle error names involved goals — inspection-only; causal coverage not established for this full clause
- graph#acyclic: 6: missing serves target refused — inspection-only; causal coverage not established for this full clause
- graph#acyclic: 7: missing governs target refused — inspection-only; causal coverage not established for this full clause
- graph#acyclic: 8: oppositely directed different relations allowed — inspection-only; causal coverage not established for this full clause

Checked: Two-node cycles of both kinds, missing serves edge, opposite different-kind positive.
Gap: Self-cycle boundary and missing governs edge not in actual tagged fixture; stable C05 executes self/three-node behavior independently.
Assertions: test/goals.test.js: 77, test/goals.test.js: 78, test/goals.test.js: 79
Causal: not executed

## graph#resolution — graph#resolution transitive rules are root first and cannot be opted out

test/goals.test.js: 81; runtime pass.
Resolution follows accepted governs edges transitively, root first, to build a goal's obligations; the submitter never chooses which apply.

- graph#resolution: 1: Resolution follows accepted governs edges transitively, root first, to build a goal's obligations; the submitter never chooses which apply. — inspection-only; causal coverage not established for this full clause

Checked: Merged tighter descendant rule on transitive leaf.
Gap: Same-identity merge leaves one rule, so root-first ordering of distinct obligations not directly asserted.
Assertions: test/goals.test.js: 83, test/goals.test.js: 84
Causal: not executed

## graph#same-measure — graph#same-measure only full measure identity merges

test/goals.test.js: 86; runtime pass.
Two bounds merge to the stricter only when they are the same measure (definition, version, unit); otherwise both stand.

- graph#same-measure: 1: Two bounds merge to the stricter only when they are the same measure (definition, version, unit); otherwise both stand. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 88
Causal: not executed

## graph#authority — graph#authority loosening names imposer and child unless open

test/goals.test.js: 90; runtime pass.
Authority follows imposition: a governed goal that declares a looser threshold than one it inherits is a resolution error naming both goals, unless the imposing goal marked the bound open, which is its owner loosening in advance.

- graph#authority: 1: Authority follows imposition: a governed goal that declares a looser threshold than one it inherits is a resolution error naming both goals, unless the imposing goal marked the bound open, which is its owner loosening in advance. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 91, test/goals.test.js: 92
Causal: declared-authority detected-observable

## graph#choice-fixed — graph#choice-fixed conflicting choices require the governing open marker

test/goals.test.js: 94; runtime pass.
A check's choice is fixed by the governing goal unless marked open: a governed goal that declares a different choice than one it inherits is a resolution error naming both goals.

- graph#choice-fixed: 1: A check's choice is fixed by the governing goal unless marked open: a governed goal that declares a different choice than one it inherits is a resolution error naming both goals. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 97, test/goals.test.js: 98
Causal: not executed

## graph#conflicts — graph#conflicts unsatisfiable bounds stop resolution

test/goals.test.js: 100; runtime pass.
Conflicts (incompatible choices, unsatisfiable bounds) fail loudly and stop resolution until an owner settles them.

- graph#conflicts: 1: Conflicts (incompatible choices, unsatisfiable bounds) fail loudly and stop resolution until an owner settles them. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 101
Causal: not executed

## graph#lockfile — graph#lockfile stable lock changes with bounds and reveals loosening

test/goals.test.js: 103; runtime pass.
The resolved obligations of every workspace goal and their hash go in a lockfile, agrestic.lock; the hash is stable while nothing changes and moves when a bound does, and a loosening is found by diffing the resolved rules of two goal sets.

- graph#lockfile: 1: The resolved obligations of every workspace goal and their hash go in a lockfile, agrestic.lock; the hash is stable while nothing changes and moves when a bound does, and a loosening is found by diffing the resolved rules of two goal sets. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/goals.test.js: 105, test/goals.test.js: 106, test/goals.test.js: 107, test/goals.test.js: 108
Causal: not executed

## goal.unit#workspace — goal.unit#workspace lands only on target-owned workspace

test/remaining.test.js: 5; runtime pass.
A goal may own a workspace, a git repo where work lands, and work lands only in the workspace of the goal it is submitted to.

- goal.unit#workspace: 1: A goal may own a workspace, a git repo where work lands, and work lands only in the workspace of the goal it is submitted to. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 9, test/remaining.test.js: 10
Causal: not executed

## goal.unit#measure-identity — goal.unit#measure-identity input version and unit determine identity

test/remaining.test.js: 12; runtime pass.
A measure's identity is the input it reads, its version and its unit; authors bump the version when the definition changes. Measures are pure.

- goal.unit#measure-identity: 1: A measure's identity is the input it reads, its version and its unit; authors bump the version when the definition changes. — inspection-only; causal coverage not established for this full clause
- goal.unit#measure-identity: 2: Measures are pure. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 15, test/remaining.test.js: 16
Causal: not executed

## goal.unit#verdicts — goal.unit#verdicts pass fail and unknown are distinct and unknown cannot land

test/remaining.test.js: 18; runtime pass.
Every verdict is pass, fail or unknown, and unknown never passes.

- goal.unit#verdicts: 1: Every verdict is pass, fail or unknown, and unknown never passes. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 20, test/remaining.test.js: 21, test/remaining.test.js: 23, test/remaining.test.js: 24
Causal: not executed

## goal.unit#harness-classifies — goal.unit#harness-classifies model-derived artifact payload is mechanical by namespace

test/remaining.test.js: 26; runtime pass.
Any other attested input is mechanical: the engine does not inspect a payload to decide whether a model produced it, and the harness answers for naming its inputs truthfully.

- goal.unit#harness-classifies: 1: Any other attested input is mechanical: the engine does not inspect a payload to decide whether a model produced it, and the harness answers for naming its inputs truthfully. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 29
Causal: not executed

## goal.unit#typed-facets — goal.unit#typed-facets runtime refuses mismatches and allows valid positive controls

test/remaining.test.js: 31; runtime pass.
In a goal file the facets are typed against each other: a hold matches its measure's kind (a threshold on a quantity, a choice of the type the check reads, true for an approval), a target needs a quantity, and a judge comes with its criteria. A mismatch does not typecheck, and goal refuses it at runtime as well.

- goal.unit#typed-facets: 1: quantity hold threshold typing — inspection-only; causal coverage not established for this full clause
- goal.unit#typed-facets: 2: check hold choice typing — inspection-only; causal coverage not established for this full clause
- goal.unit#typed-facets: 3: approval hold typing — inspection-only; causal coverage not established for this full clause
- goal.unit#typed-facets: 4: target needs quantity typing — inspection-only; causal coverage not established for this full clause
- goal.unit#typed-facets: 5: judge needs criteria typing — inspection-only; causal coverage not established for this full clause
- goal.unit#typed-facets: 6: each mismatch refuses at runtime — inspection-only; causal coverage not established for this full clause
- goal.unit#typed-facets: 7: each mismatch fails typecheck — inspection-only; causal coverage not established for this full clause

Checked: Valid runtime quantity hold/target and two runtime mismatch refusals.
Gap: Tagged runtime test does not invoke compiler. Separate test/types.ts compile-time fixtures run through typecheck:goals in npm test, but this actual tagged runtime test checks only runtime mismatches; no executable tagged compiler-contract mutation performed.
Assertions: test/remaining.test.js: 32, test/remaining.test.js: 33, test/remaining.test.js: 34
Causal: not executed

## goal.unit#binding-goal — goal.unit#binding-goal results and blocks name the final tightening goal

test/remaining.test.js: 36; runtime pass.
Every result and every block is named after the goal whose bound binds: the last goal to tighten it, or the one that imposed it.

- goal.unit#binding-goal: 1: Every result and every block is named after the goal whose bound binds: the last goal to tighten it, or the one that imposed it. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 40, test/remaining.test.js: 41
Causal: not executed

## graph#policy — graph#policy ordinary governing goals impose holds without a handshake

test/remaining.test.js: 43; runtime pass.
A policy package is an ordinary goal that governs others, and its holds reach every goal below it. An edge is accepted when it appears in the goal files in force; there is no further handshake.

- graph#policy: 1: A policy package is an ordinary goal that governs others, and its holds reach every goal below it. — inspection-only; causal coverage not established for this full clause
- graph#policy: 2: An edge is accepted when it appears in the goal files in force; there is no further handshake. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 45
Causal: not executed

## submit#side-calls — submit#side-calls claim checkpoint observe and judgment use the same signed ledger path

test/remaining.test.js: 47; runtime pass.
Claims, checkpoints, observations and judgments are records written through the same signed path; they are their own calls beside submit, not kinds of it.

- submit#side-calls: 1: Claims, checkpoints, observations and judgments are records written through the same signed path; they are their own calls beside submit, not kinds of it. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 54
Causal: not executed

## submit#repairs-unblocked — submit#repairs-unblocked unmet targets and stalled signals never gate a passing hold

test/remaining.test.js: 58; runtime pass.
Only holds gate, never targets or health signals, so a repair lands while the shortfall it addresses is still visible.

- submit#repairs-unblocked: 1: Only holds gate, never targets or health signals, so a repair lands while the shortfall it addresses is still visible. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 61, test/remaining.test.js: 62, test/remaining.test.js: 63
Causal: not executed

## records#shape — records#shape outcome includes its chain signature provenance rationale evidence results and lock

test/remaining.test.js: 65; runtime pass.
A record names its previous record (the chain is the ledger), its kind (claim, checkpoint, land, reject, override, observe, judgment), request id, goal, the workspace head after a land, the lock it was checked against, the actor, the accountable person it acts on behalf of (required for every agent), the goals it serves, why, the hashes of the attested inputs it read, every measure's result, and a signature.

- records#shape: 1: previous chain link — inspection-only; causal coverage not established for this full clause
- records#shape: 2: record kind — inspection-only; causal coverage not established for this full clause
- records#shape: 3: request id — inspection-only; causal coverage not established for this full clause
- records#shape: 4: goal — inspection-only; causal coverage not established for this full clause
- records#shape: 5: workspace head after land — inspection-only; causal coverage not established for this full clause
- records#shape: 6: checked lock — inspection-only; causal coverage not established for this full clause
- records#shape: 7: actor — inspection-only; causal coverage not established for this full clause
- records#shape: 8: agent accountable person — inspection-only; causal coverage not established for this full clause
- records#shape: 9: serves — inspection-only; causal coverage not established for this full clause
- records#shape: 10: why — inspection-only; causal coverage not established for this full clause
- records#shape: 11: read input hashes — inspection-only; causal coverage not established for this full clause
- records#shape: 12: every measure result — inspection-only; causal coverage not established for this full clause
- records#shape: 13: signature — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 69, test/remaining.test.js: 70, test/remaining.test.js: 71, test/remaining.test.js: 72
Causal: not executed

## records#audit — records#audit chain alone answers actor accountable goal lock and rationale

test/remaining.test.js: 75; runtime pass.
Who acted, for whom, on which goal, under which lock and why can be answered from the chains alone, with no other source.

- records#audit: 1: Who acted, for whom, on which goal, under which lock and why can be answered from the chains alone, with no other source. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 79, test/remaining.test.js: 80
Causal: not executed

## inputs.attested#no-substitute — inputs.attested#no-substitute unauthorized people and runners cannot substitute for named approver

test/remaining.test.js: 82; runtime pass.
Neither a runner nor another person can stand in for a named approver: an approval signed by anyone else is unknown, whatever its payload says.

- inputs.attested#no-substitute: 1: Neither a runner nor another person can stand in for a named approver: an approval signed by anyone else is unknown, whatever its payload says. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 89
Causal: not executed

## signals#calibration — signals#calibration signal reports independent operator agreement

test/remaining.test.js: 92; runtime pass.
Calibration: each judge's agreement with operators, and operators' agreement with each other, on the goal's records.

- signals#calibration: 1: Calibration: each judge's agreement with operators, and operators' agreement with each other, on the goal's records. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 99, test/remaining.test.js: 100
Causal: not executed

## judges#scoped — judges#scoped sharing a judge does not share scores across goals or subjects

test/remaining.test.js: 102; runtime pass.
Scores and calibration stay scoped to the goal and subject, even when a judge is shared.

- judges#scoped: 1: Scores and calibration stay scoped to the goal and subject, even when a judge is shared. — inspection-only; causal coverage not established for this full clause

Checked: Shared judge, one goal has score and another none.
Gap: No same-goal different-subject calibration assertion; other judges#agreement tag covers separate fixture.
Assertions: test/remaining.test.js: 106, test/remaining.test.js: 107
Causal: not executed

## judges#runner — judges#runner agent and trusted runner records name the judge revision

test/remaining.test.js: 109; runtime pass.
A harness or trusted runner executes the judge and the engine records its score as a judgment record; an agent's judgment must name the judge identity it ran.

- judges#runner: 1: A harness or trusted runner executes the judge and the engine records its score as a judgment record; an agent's judgment must name the judge identity it ran. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 112, test/remaining.test.js: 115
Causal: not executed

## git.truth#memory-store — git.truth#memory-store disjoint patches carry, conflicting patches reject without moving files

test/remaining.test.js: 118; runtime pass.
An in-memory store, where a state is a set of files and a change is a patch, obeys the same integrity and atomicity guarantees as the git store.

- git.truth#memory-store: 1: An in-memory store, where a state is a set of files and a change is a patch, obeys the same integrity and atomicity guarantees as the git store. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/remaining.test.js: 121, test/remaining.test.js: 123, test/remaining.test.js: 124, test/remaining.test.js: 125
Causal: not executed

## git.truth#inputs-kept — git.truth#inputs-kept admitted inputs and record appear together under content hash

test/remaining.test.js: 127; runtime pass.
Admitted attested inputs are kept in the store by content hash, in the same write as the record that read them, and can be read back by hash.

- git.truth#inputs-kept: 1: Admitted attested inputs are kept in the store by content hash, in the same write as the record that read them, and can be read back by hash. — inspection-only; causal coverage not established for this full clause

Checked: Positive same-write admitted-input lookup matches hash and record.
Gap: No refused write rollback in this tag; atomic evidence survivor illustrates gap elsewhere.
Assertions: test/remaining.test.js: 129, test/remaining.test.js: 131, test/remaining.test.js: 132
Causal: not executed

## build.tests#names-entries — build.tests#names-entries a passing title names one known entry for runner attestation

test/runner.test.js: 6; runtime pass.
A test names the acceptance entry it demonstrates in its title as goal#entry, for example claims#lock. A trusted runner counts an entry demonstrated when a passing test names it, and attests that per goal for the goal's demonstrated measure.

- build.tests#names-entries: 1: A test names the acceptance entry it demonstrates in its title as goal#entry, for example claims#lock. — inspection-only; causal coverage not established for this full clause
- build.tests#names-entries: 2: A trusted runner counts an entry demonstrated when a passing test names it, and attests that per goal for the goal's demonstrated measure. — inspection-only; causal coverage not established for this full clause

Checked: Classifier returns known tag and accepts untagged test.
Gap: Does not itself exercise runner attestation or passing/failing runtime classification; observed runtime ledger separate.
Assertions: test/runner.test.js: 7, test/runner.test.js: 8
Causal: not executed

## build.tests#one-entry — build.tests#one-entry two tags and nonexistent entries demonstrate nothing and are faults

test/runner.test.js: 10; runtime pass.
A test names at most one entry. A title naming two or more, or naming an entry that does not exist, demonstrates nothing and counts as a fault.

- build.tests#one-entry: 1: A test names at most one entry. — inspection-only; causal coverage not established for this full clause
- build.tests#one-entry: 2: A title naming two or more, or naming an entry that does not exist, demonstrates nothing and counts as a fault. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/runner.test.js: 13, test/runner.test.js: 14, test/runner.test.js: 16
Causal: not executed

## build.tests#behavior — build.tests#behavior assertions distinguish passing holds from refused work and unchanged state

test/runner.test.js: 18; runtime pass.
Tests demonstrate the required behavior, including refusals and unchanged state after failure, rather than only counting successful calls.

- build.tests#behavior: 1: Tests demonstrate the required behavior, including refusals and unchanged state after failure, rather than only counting successful calls. — inspection-only; causal coverage not established for this full clause

Checked: One passing submit and one failed hold with unchanged head/failing result.
Gap: A local example cannot demonstrate the quality of all suite tests; mutation survivors remain.
Assertions: test/runner.test.js: 20, test/runner.test.js: 23, test/runner.test.js: 24, test/runner.test.js: 25
Causal: not executed

## git.truth#git-store — git.truth#git-store real repository signs lands reopens and never touches working files

test/stores.test.js: 20; runtime pass.
A git-backed store runs the engine end to end against a real repository. It moves refs without touching a working tree.

- git.truth#git-store: 1: A git-backed store runs the engine end to end against a real repository. — inspection-only; causal coverage not established for this full clause
- git.truth#git-store: 2: It moves refs without touching a working tree. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/stores.test.js: 33, test/stores.test.js: 34, test/stores.test.js: 35, test/stores.test.js: 36, test/stores.test.js: 38, test/stores.test.js: 39, test/stores.test.js: 40
Causal: not executed

## git.truth#candidate — git.truth#candidate merge-tree candidate is deterministic and carries disjoint changes

test/stores.test.js: 46; runtime pass.
A workspace is a branch and a change is a commit; carrying a change onto a moved head uses merge-tree. The candidate is a function of head, base and change alone, never of the clock, so the state a runner attested is the state submit lands.

- git.truth#candidate: 1: A workspace is a branch and a change is a commit; carrying a change onto a moved head uses merge-tree. — inspection-only; causal coverage not established for this full clause
- git.truth#candidate: 2: The candidate is a function of head, base and change alone, never of the clock, so the state a runner attested is the state submit lands. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/stores.test.js: 60, test/stores.test.js: 61, test/stores.test.js: 62
Causal: not executed

## git.truth#record-refs — git.truth#record-refs distinct goals have independent commit chains

test/stores.test.js: 68; runtime pass.
Each goal's records live on its own ref, refs/records/<goal>, as commits, so busy goals never contend.

- git.truth#record-refs: 1: Each goal's records live on its own ref, refs/records/<goal>, as commits, so busy goals never contend. — inspection-only; causal coverage not established for this full clause

Checked: One goal ref is a commit containing same goal.
Gap: Title says distinct goals but only one goal fixture; independent contention/isolation clause not checked.
Assertions: test/stores.test.js: 74, test/stores.test.js: 75
Causal: not executed

## git.truth#one-append — git.truth#one-append duplicate valid old-tip appends leave both stores unchanged

test/stores.test.js: 81; runtime pass.
A write holds at most one append per chain, so two records both claiming the old tip are never accepted. Either store rejects an invalid write without changing any chain, claim or workspace head, and competing writes from the same tip have only one winner.

- git.truth#one-append: 1: at most one append per chain — inspection-only; causal coverage not established for this full clause
- git.truth#one-append: 2: independently valid same-old-tip pair refused — inspection-only; causal coverage not established for this full clause
- git.truth#one-append: 3: invalid memory write preserves all chains — inspection-only; causal coverage not established for this full clause
- git.truth#one-append: 4: invalid memory write preserves claims — inspection-only; causal coverage not established for this full clause
- git.truth#one-append: 5: invalid memory write preserves heads — inspection-only; causal coverage not established for this full clause
- git.truth#one-append: 6: invalid Git write preserves all chains — inspection-only; causal coverage not established for this full clause
- git.truth#one-append: 7: invalid Git write preserves claims — inspection-only; causal coverage not established for this full clause
- git.truth#one-append: 8: invalid Git write preserves heads — inspection-only; causal coverage not established for this full clause
- git.truth#one-append: 9: competing same-tip writes exactly one winner — inspection-only; causal coverage not established for this full clause

Checked: Both backends valid signed same-tip records; duplicate refusal, head/tip unchanged, single success, competing append loses.
Gap: No live claim in fixture and no evidence preservation assertion. Duplicate failure clearing claims survives; independent valid same-tip pair deletes existing claim.
Assertions: test/stores.test.js: 92, test/stores.test.js: 93, test/stores.test.js: 94, test/stores.test.js: 95, test/stores.test.js: 96, test/stores.test.js: 97
Causal: declared-duplicate-append detected-observable; one-append-claim-preservation survived

## records#signing — records#signing actor and engine signatures both cover immutable record data

test/stores.test.js: 104; runtime pass.
Every record is signed by its actor and co-signed by the engine that appends it, and names that engine. Keys are bound to an identity, so an agent can use one per session and hold no long-lived secret.

- records#signing: 1: actor signs every record — inspection-only; causal coverage not established for this full clause
- records#signing: 2: engine co-signs every record — inspection-only; causal coverage not established for this full clause
- records#signing: 3: record names appending engine — inspection-only; causal coverage not established for this full clause
- records#signing: 4: keys bound to identity — inspection-only; causal coverage not established for this full clause
- records#signing: 5: agent can use session key without long-lived secret — inspection-only; causal coverage not established for this full clause

Checked: Valid control plus malformed actor signature with fresh engine signature/hash, malformed engine signature with fresh hash; identity fields checked.
Gap: Engine role not independently exercised. Trusted person co-signing as engine accepted by role-bypass mutant and named test passes. Session key multiplicity clause only inspection.
Assertions: test/stores.test.js: 109, test/stores.test.js: 113, test/stores.test.js: 115, test/stores.test.js: 116, test/stores.test.js: 117
Causal: declared-actor-signature detected-observable; declared-engine-signature detected-observable; signing-engine-identity survived

## records#chain-verified — records#chain-verified missing reordered duplicated and altered links are errors

test/stores.test.js: 119; runtime pass.
A chain can be verified end to end: every previous link and both signatures must agree, and missing, reordered, duplicated or altered records are detected. Every append, including a batch, preserves one unbroken chain per goal.

- records#chain-verified: 1: end-to-end previous links — inspection-only; causal coverage not established for this full clause
- records#chain-verified: 2: actor signatures — inspection-only; causal coverage not established for this full clause
- records#chain-verified: 3: engine signatures — inspection-only; causal coverage not established for this full clause
- records#chain-verified: 4: missing record detection — inspection-only; causal coverage not established for this full clause
- records#chain-verified: 5: reordered record detection — inspection-only; causal coverage not established for this full clause
- records#chain-verified: 6: duplicate record detection — inspection-only; causal coverage not established for this full clause
- records#chain-verified: 7: altered record detection — inspection-only; causal coverage not established for this full clause
- records#chain-verified: 8: single append unbroken chain — inspection-only; causal coverage not established for this full clause
- records#chain-verified: 9: batch append unbroken chain — inspection-only; causal coverage not established for this full clause

Checked: Actual two signed records; missing/reordered/duplicate/altered sequence injections refused.
Gap: Link bypass detected. Every append/batch guarantee not exercised by this tag; duplicate batch tested under different tag.
Assertions: test/stores.test.js: 127
Causal: declared-chain-link detected-observable

## records#verify-on-read — records#verify-on-read a warmed reader only verifies suffix and refuses nonextension

test/stores.test.js: 130; runtime pass.
The engine verifies every link and both signatures of a chain against the trust ring before believing it. Once verified, a moved tip costs only the new records, verified as an extension of the old tip, and a chain that no longer extends it is an error. A chain that does not verify is an error, never a view.

- records#verify-on-read: 1: verify every link before belief — inspection-only; causal coverage not established for this full clause
- records#verify-on-read: 2: verify actor signature before belief — inspection-only; causal coverage not established for this full clause
- records#verify-on-read: 3: verify engine signature before belief — inspection-only; causal coverage not established for this full clause
- records#verify-on-read: 4: trust-ring authority — inspection-only; causal coverage not established for this full clause
- records#verify-on-read: 5: new tip verifies only new suffix — inspection-only; causal coverage not established for this full clause
- records#verify-on-read: 6: nonextending chain error — inspection-only; causal coverage not established for this full clause
- records#verify-on-read: 7: invalid chain never returned as view — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/stores.test.js: 142, test/stores.test.js: 147, test/stores.test.js: 150
Causal: not executed

## git.truth#write — git.truth#write all comparisons are checked before any authoritative ref changes

test/stores.test.js: 152; runtime pass.
The engine reaches git through a store interface. Its one mutation is a write: a set of compare-and-swap updates applied together or not at all, every comparison checked before anything moves; in git it is one update-ref transaction.

- git.truth#write: 1: The engine reaches git through a store interface. — inspection-only; causal coverage not established for this full clause
- git.truth#write: 2: Its one mutation is a write: a set of compare-and-swap updates applied together or not at all, every comparison checked before anything moves; in git it is one update-ref transaction. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/stores.test.js: 161, test/stores.test.js: 162, test/stores.test.js: 163, test/stores.test.js: 164
Causal: not executed

## git.truth#updates — git.truth#updates append claim create/delete and head CAS use one atomic store write

test/stores.test.js: 171; runtime pass.
A write's updates are: append a record if the chain has not moved, create a claim ref if absent or delete it if unchanged, and move a workspace head if it is still where it was checked.

- git.truth#updates: 1: A write's updates are: append a record if the chain has not moved, create a claim ref if absent or delete it if unchanged, and move a workspace head if it is still where it was checked. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/stores.test.js: 176, test/stores.test.js: 178, test/stores.test.js: 180, test/stores.test.js: 182, test/stores.test.js: 183
Causal: not executed

## build.tests#real-git — build.tests#real-git working-tree changes are not needed to observe through a real GitStore

test/stores.test.js: 189; runtime pass.
The git store is exercised against a real repository, not a mock of git.

- build.tests#real-git: 1: The git store is exercised against a real repository, not a mock of git. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/stores.test.js: 195, test/stores.test.js: 196, test/stores.test.js: 197
Causal: not executed

## submit#measures-candidate — submit#measures-candidate passing evidence lands the exact candidate

test/submit.test.js: 5; runtime pass.
A submit resolves the holds governing its target and measures the candidate state (base + change) against each using only attested inputs.

- submit#measures-candidate: 1: A submit resolves the holds governing its target and measures the candidate state (base + change) against each using only attested inputs. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 9, test/submit.test.js: 10, test/submit.test.js: 11, test/submit.test.js: 12
Causal: not executed

## submit#rejected — submit#rejected failed holds are recorded without moving the head

test/submit.test.js: 14; runtime pass.
A submit that does not land is recorded as a reject, with the results and blocks that stopped it.

- submit#rejected: 1: nonland submit gets reject record — inspection-only; causal coverage not established for this full clause
- submit#rejected: 2: reject retains measure results — inspection-only; causal coverage not established for this full clause
- submit#rejected: 3: reject retains stopping blocks — inspection-only; causal coverage not established for this full clause

Checked: Reject kind, head unchanged, one record, first block goal.
Gap: No result retention assertion. Empty results on reject survives; valid failing result omitted in independent control.
Assertions: test/submit.test.js: 17, test/submit.test.js: 18, test/submit.test.js: 19, test/submit.test.js: 20
Causal: reject-results survived

## submit#request-id — submit#request-id replay includes the complete prior rejection

test/submit.test.js: 22; runtime pass.
Every submit carries a request id, and repeating it returns the complete prior outcome for every target, rejections included, without a second land or record.

- submit#request-id: 1: Every submit carries a request id, and repeating it returns the complete prior outcome for every target, rejections included, without a second land or record. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 25, test/submit.test.js: 26
Causal: declared-request-replay detected-observable

## submit#check-preview — submit#check-preview predicts outcome without records or refs

test/submit.test.js: 28; runtime pass.
check reports what submit would do for the same request and snapshot, including override expiry, the repair-only freeze and claim authority, and writes no record or ref.

- submit#check-preview: 1: same-request/snapshot agreement — inspection-only; causal coverage not established for this full clause
- submit#check-preview: 2: override expiry accounted — inspection-only; causal coverage not established for this full clause
- submit#check-preview: 3: repair-only freeze accounted — inspection-only; causal coverage not established for this full clause
- submit#check-preview: 4: claim authority accounted — inspection-only; causal coverage not established for this full clause
- submit#check-preview: 5: no records written — inspection-only; causal coverage not established for this full clause
- submit#check-preview: 6: no refs written — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 31, test/submit.test.js: 32, test/submit.test.js: 33, test/submit.test.js: 35, test/submit.test.js: 36
Causal: declared-preview-write detected-observable

## submit#carry — submit#carry stale evidence is unknown and a genuine merge conflict is recorded

test/submit.test.js: 38; runtime pass.
A change made on an older base is carried onto the current head (in git, merge-tree) and that result is the candidate. Evidence about a stale candidate makes the verdict unknown rather than rejecting the base outright, and a genuine merge conflict is a recorded rejection.

- submit#carry: 1: A change made on an older base is carried onto the current head (in git, merge-tree) and that result is the candidate. — inspection-only; causal coverage not established for this full clause
- submit#carry: 2: Evidence about a stale candidate makes the verdict unknown rather than rejecting the base outright, and a genuine merge conflict is a recorded rejection. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 42, test/submit.test.js: 43, test/submit.test.js: 47, test/submit.test.js: 48
Causal: not executed

## submit#multi-goal — submit#multi-goal each target receives a signed outcome and replay returns both

test/submit.test.js: 50; runtime pass.
A change spanning several goals is one submit checked against the union of their holds. Each named target receives its own signed outcome record on its own chain, with the shared request id and candidate head.

- submit#multi-goal: 1: A change spanning several goals is one submit checked against the union of their holds. — inspection-only; causal coverage not established for this full clause
- submit#multi-goal: 2: Each named target receives its own signed outcome record on its own chain, with the shared request id and candidate head. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 56, test/submit.test.js: 57, test/submit.test.js: 58, test/submit.test.js: 59
Causal: not executed

## submit#one-write — submit#one-write failed atomic write changes no head, records, inputs or claim

test/submit.test.js: 61; runtime pass.
The new head, every target's record, the release of a completed claim and the inputs read are one store write: a conflict or write failure leaves all of them unchanged.

- submit#one-write: 1: workspace head atomic — inspection-only; causal coverage not established for this full clause
- submit#one-write: 2: every target record atomic — inspection-only; causal coverage not established for this full clause
- submit#one-write: 3: completed claim release atomic — inspection-only; causal coverage not established for this full clause
- submit#one-write: 4: admitted inputs atomic — inspection-only; causal coverage not established for this full clause
- submit#one-write: 5: conflict leaves every authoritative component unchanged — inspection-only; causal coverage not established for this full clause
- submit#one-write: 6: write failure leaves every authoritative component unchanged — inspection-only; causal coverage not established for this full clause

Checked: No-op rejected write leaves one target head/tip/claim/input unchanged.
Gap: Does not execute underlying store failure or multi-target partial write. Atomic multi-target mutant survives; independent control changes first record, deletes claim, admits evidence on failed CAS.
Assertions: test/submit.test.js: 70, test/submit.test.js: 71, test/submit.test.js: 72, test/submit.test.js: 73, test/submit.test.js: 74
Causal: atomic-multi-target survived

## submit#queue — submit#queue overlapping submissions evaluate serially on actual heads

test/submit.test.js: 76; runtime pass.
Submits to the same goal are evaluated one at a time, in order, each against the head it will actually land on.

- submit#queue: 1: Submits to the same goal are evaluated one at a time, in order, each against the head it will actually land on. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 79, test/submit.test.js: 80, test/submit.test.js: 81, test/submit.test.js: 82
Causal: not executed

## submit#retry-concurrent — submit#retry-concurrent record movement causes a fresh measurement

test/submit.test.js: 84; runtime pass.
When another writer moves the head or a record tip after evaluation, submit starts again from a fresh snapshot and re-measures everything, a bounded number of times, then returns a retryable conflict having changed nothing. A verdict is never reused for a different candidate.

- submit#retry-concurrent: 1: workspace head movement forces fresh snapshot — inspection-only; causal coverage not established for this full clause
- submit#retry-concurrent: 2: record tip movement forces fresh snapshot — inspection-only; causal coverage not established for this full clause
- submit#retry-concurrent: 3: remeasure all obligations — inspection-only; causal coverage not established for this full clause
- submit#retry-concurrent: 4: bounded retries — inspection-only; causal coverage not established for this full clause
- submit#retry-concurrent: 5: exhaustion explicit retryable conflict — inspection-only; causal coverage not established for this full clause
- submit#retry-concurrent: 6: exhaustion no own authoritative changes — inspection-only; causal coverage not established for this full clause
- submit#retry-concurrent: 7: never reuse verdict for changed candidate — inspection-only; causal coverage not established for this full clause

Checked: Injected write refusal causes two write calls, one eventual record.
Gap: Does not assert two measurement invocations or fresh candidate. Cached-evaluation mutant survives; independent measure counter observes one rather than two.
Assertions: test/submit.test.js: 95, test/submit.test.js: 96, test/submit.test.js: 97
Causal: retry-remeasure survived

## submit#expectation — submit#expectation land expectation becomes review until observe

test/submit.test.js: 99; runtime pass.
A submit may carry an expected outcome and when it should be observable. A land records it, and it becomes the goal's next review until an observe follows; then the goal file's review stands. When no expectation is given none is invented.

- submit#expectation: 1: A submit may carry an expected outcome and when it should be observable. — inspection-only; causal coverage not established for this full clause
- submit#expectation: 2: A land records it, and it becomes the goal's next review until an observe follows; then the goal file's review stands. — inspection-only; causal coverage not established for this full clause
- submit#expectation: 3: When no expectation is given none is invented. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 102, test/submit.test.js: 104, test/submit.test.js: 107
Causal: not executed

## submit#no-self-grading — submit#no-self-grading changed goal files cannot weaken definitions in force

test/submit.test.js: 109; runtime pass.
A change is measured with the goals, measures, bounds and judges in force before it; a change to goal files applies to later submits only, once the harness reloads the engine with it.

- submit#no-self-grading: 1: A change is measured with the goals, measures, bounds and judges in force before it; a change to goal files applies to later submits only, once the harness reloads the engine with it. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 112, test/submit.test.js: 113
Causal: not executed

## submit#break-glass — submit#break-glass only a named person can bypass exactly failing holds

test/submit.test.js: 115; runtime pass.
A named person, never an agent, may land a change that fails a hold by naming exactly the holds it bypasses, with a reason and an expiry (72 hours by default). The failing result stays failed, the override is recorded, and an achieve-goal with a named owner is returned for adoption to restore compliance.

- submit#break-glass: 1: A named person, never an agent, may land a change that fails a hold by naming exactly the holds it bypasses, with a reason and an expiry (72 hours by default). — inspection-only; causal coverage not established for this full clause
- submit#break-glass: 2: The failing result stays failed, the override is recorded, and an achieve-goal with a named owner is returned for adoption to restore compliance. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 117, test/submit.test.js: 120, test/submit.test.js: 121, test/submit.test.js: 122, test/submit.test.js: 123, test/submit.test.js: 124, test/submit.test.js: 125
Causal: not executed

## submit#repair-only — submit#repair-only expired override freezes unrelated work until a passing repair

test/submit.test.js: 127; runtime pass.
Past an override's expiry the goal accepts only repair submits: submits that serve the repair goal, checked under every hold including the bypassed ones. The override is resolved when a later land or observe shows the bypassed holds passing.

- submit#repair-only: 1: Past an override's expiry the goal accepts only repair submits: submits that serve the repair goal, checked under every hold including the bypassed ones. — inspection-only; causal coverage not established for this full clause
- submit#repair-only: 2: The override is resolved when a later land or observe shows the bypassed holds passing. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 132, test/submit.test.js: 134, test/submit.test.js: 135
Causal: declared-repair-freeze detected-observable

## submit#no-second-bypass — submit#no-second-bypass repair cannot re-override expired holds

test/submit.test.js: 137; runtime pass.
A repair clearing an expired override cannot attach another override to bypass the failing holds again.

- submit#no-second-bypass: 1: A repair clearing an expired override cannot attach another override to bypass the failing holds again. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 142, test/submit.test.js: 143
Causal: declared-second-bypass detected-observable

## submit#serves-in-force — submit#serves-in-force unknown serving goal refuses before writes

test/submit.test.js: 145; runtime pass.
A submit's serves names goals in force, or the repair goal of an override on its target, which exists before the harness adopts it; anything else is refused before anything is written.

- submit#serves-in-force: 1: A submit's serves names goals in force, or the repair goal of an override on its target, which exists before the harness adopts it; anything else is refused before anything is written. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 147, test/submit.test.js: 148
Causal: not executed

## inputs.attested#bound — inputs.attested#bound evidence for another candidate is not admitted

test/submit.test.js: 150; runtime pass.
Inputs are content-addressed and bound to the exact candidate state they describe; evidence about any other state is not admitted.

- inputs.attested#bound: 1: Inputs are content-addressed and bound to the exact candidate state they describe; evidence about any other state is not admitted. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 154, test/submit.test.js: 155, test/submit.test.js: 156
Causal: declared-bound-input detected-observable

## inputs.attested#attesters — inputs.attested#attesters submitting runner and accountable person cannot attest artifacts

test/submit.test.js: 158; runtime pass.
A trusted runner attests artifacts (test results, coverage, licenses) and a named person attests approvals. An input signed by the submitting actor or the accountable person, other than their own approval, is not admitted.

- inputs.attested#attesters: 1: trusted runner artifact admission — inspection-only; causal coverage not established for this full clause
- inputs.attested#attesters: 2: named person approval admission — inspection-only; causal coverage not established for this full clause
- inputs.attested#attesters: 3: submitting actor cannot attest other inputs — inspection-only; causal coverage not established for this full clause
- inputs.attested#attesters: 4: accountable person cannot attest other inputs — inspection-only; causal coverage not established for this full clause
- inputs.attested#attesters: 5: own approval exception admitted — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 165, test/submit.test.js: 168
Causal: not executed

## inputs.attested#approver-policy — inputs.attested#approver-policy signer identity, never payload name, controls approval

test/submit.test.js: 170; runtime pass.
An approval measure names its authorized person or people in the goal, and the engine checks the attestation's verified signer against that list, not a name asserted inside the payload.

- inputs.attested#approver-policy: 1: An approval measure names its authorized person or people in the goal, and the engine checks the attestation's verified signer against that list, not a name asserted inside the payload. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 176
Causal: declared-approver detected-observable

## inputs.attested#unknown — inputs.attested#unknown absent and invalid signatures produce unknown

test/submit.test.js: 179; runtime pass.
A missing, mismatched or unverifiable input makes its measure unknown.

- inputs.attested#unknown: 1: missing input unknown — inspection-only; causal coverage not established for this full clause
- inputs.attested#unknown: 2: wrong-subject input unknown — inspection-only; causal coverage not established for this full clause
- inputs.attested#unknown: 3: unverifiable input unknown — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 186
Causal: not executed

## inputs.attested#replay — inputs.attested#replay stored attestation reproduces the measured result

test/submit.test.js: 189; runtime pass.
A verdict re-run later from the inputs its record names, read back from the store, gives the same answer.

- inputs.attested#replay: 1: A verdict re-run later from the inputs its record names, read back from the store, gives the same answer. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 193, test/submit.test.js: 195
Causal: not executed

## records#trust-ring — records#trust-ring agents require a known person before any write

test/submit.test.js: 197; runtime pass.
The trust ring, the harness's identities and public keys, is the only authority on who exists. An agent's accountable identity must be a person in it; another agent, a runner, an unknown identity or a person outside the ring is refused before anything is written.

- records#trust-ring: 1: The trust ring, the harness's identities and public keys, is the only authority on who exists. — inspection-only; causal coverage not established for this full clause
- records#trust-ring: 2: An agent's accountable identity must be a person in it; another agent, a runner, an unknown identity or a person outside the ring is refused before anything is written. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 200, test/submit.test.js: 201, test/submit.test.js: 204
Causal: declared-untrusted-agent detected-observable

## records#certified — records#certified changed lock is stale until an unchanged-head observe

test/submit.test.js: 206; runtime pass.
Certified means the head has a passing record whose lock matches today's resolution. A tightened bound makes the head visibly stale, and re-checking the unchanged head (an observe record) can clear it without inventing a change.

- records#certified: 1: Certified means the head has a passing record whose lock matches today's resolution. — inspection-only; causal coverage not established for this full clause
- records#certified: 2: A tightened bound makes the head visibly stale, and re-checking the unchanged head (an observe record) can clear it without inventing a change. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 209, test/submit.test.js: 212, test/submit.test.js: 215, test/submit.test.js: 216
Causal: not executed

## records#states — records#states failing observations and uncertified heads are visible

test/submit.test.js: 218; runtime pass.
A head whose record at today's lock fails is failing; a head landed by an unresolved override is overridden; a head with no record is uncertified.

- records#states: 1: A head whose record at today's lock fails is failing; a head landed by an unresolved override is overridden; a head with no record is uncertified. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 220, test/submit.test.js: 222
Causal: not executed

## records#reject-blocks — records#reject-blocks non-measure blocks survive request replay

test/submit.test.js: 224; runtime pass.
A reject record carries every block it reported, including those no measure produced, so a replay by request id returns them.

- records#reject-blocks: 1: A reject record carries every block it reported, including those no measure produced, so a replay by request id returns them. — inspection-only; causal coverage not established for this full clause

Checked: Actual fixture, operations and assertions listed above are related to the entry; inspected as bounded positive/refusal evidence.
Gap: No exhaustive per-clause mutation claim. Clauses without an explicit targeted mutation remain inspection-only and unresolved under this finite fault model.
Assertions: test/submit.test.js: 228, test/submit.test.js: 229
Causal: not executed
