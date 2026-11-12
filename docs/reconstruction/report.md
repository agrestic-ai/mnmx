# Reconstruction report

Protocol: [protocol.md](protocol.md). Goals: [`goals/`](../../goals/index.ts).

## Baseline: the original against its own goals

| Hold | Result |
| --- | --- |
| api.surface | pass |
| publishable | pass |
| deps.none | pass (0) |
| build.typecheck | pass (0 errors) |
| build.tests | pass (39 ≥ 20; target 40 not yet met) |

code.story judge (fresh agent, code only): **4 / 5**, "the order of modules is
the argument". What it said keeps the original from 5: the entry point's
narrative skips `context`, `queue`, `hash`, `signing` and `stats`; it points at
the design doc instead of being it; two helpers (`landed`, `short`) are defined
once and bypassed elsewhere; `KeyRing.trust` has no callers; releasing a claim
encodes its outcome in free text that `signals` parses back; one dense
one-liner; a per-record rescan of the latest measure version; and `lock.ts`
writes a file the engine never reads.

## Iteration 1

Input: `goals/` as first written (17 goals: 5 holds, 10 statements, 1 aspire,
1 project). The agent saw nothing else. ~2,400 lines of source, ~950 of tests.

### Holds (measured by the engine)

| Hold | Result |
| --- | --- |
| api.surface | pass, after widening the measure: read/check/submit were methods on a factory-built object, and the runner only looked at class prototypes |
| publishable | pass |
| deps.none | pass (0) |
| build.typecheck | pass (0 errors) |
| build.tests | pass (45; target 40 met) |

### What the agent found ambiguous (its own report, condensed)

1. **"Accepted" governs edges**: read as "present in the goal set in force"; no two-sided handshake.
2. **"Same measure"**: identity taken as (input name, version, unit); same as the original.
3. **"submit is the only write"** vs. claims, checkpoints, observe and judgments: made submit a union over record kinds. The original exposes them as separate calls on the same record path.
4. **Three store writes** vs. releasing a claim: release became a compare-and-swap to a "released" record so the count stayed at three. The original deletes the ref if unchanged, as the design says.
5. **Merge queue**: a change whose base is no longer the head is *rejected as stale*. The original carries it onto the head with `merge-tree`; stale evidence then makes the verdict unknown.
6. **Land and record as one step**: head first, then records, retrying on chain movement. Same as the original.
7. **Expected outcome**: invented a 7-day default when none is given. The original records none.
8. **Where lifecycle and next review live**: every record carries the goal's state after it; `read` derives from the latest record. The original keeps them in the goal file, and does not yet surface a land's review as the current next review. *A gap in the original.*
9. **Break-glass**: fail or unknown both bypassable; exact set required. Same as the original.
10. **Loosening authority**: requires the imposer's own hand or an attested approval. The original only detects loosening (`loosenings`) and leaves gating it to a policy hold.
11. **Judge identity**: an engine option supplies the goals' commit. The original lets the harness pass the identity string.
12. **Noise band and ratchet arithmetic**: same choices as the original.
13. **Signals**: stalled read as "no land within 28 days"; the design defines it as a gap still open with velocity near zero. Calibration threshold and drift definition invented.
14. **Approval**: content shape invented.
15. **Owners must be people**: the design allows a role with a named decision process; the goals did not say so.
16. Left out: README, running judges, lockfile I/O (left to the harness), ancestry check between base and change.

### Judges

code.story (fresh agent, code only): **4 / 5**, the same score as the original.
What the judge said: the entry point lists twelve modules in order and claims
each exists because of the one before, and that holds for the first nine; it
breaks at the tail, where `engine` imports `series`, which imports `judges`.
Exported helpers (`judgeIdentity`, `measureKey`, `LIVE`) are re-derived by hand
in other modules. `engine.ts` is 756 of 2,390 lines and holds a graph walk, a
text renderer and the merge queue that belong in their own modules.

Closeness checklist (fresh agent, both codebases, probe scripts for the subtle
items): **31 / 34**. Full marks on 28 items; half marks on six:

| # | Item | What differed |
| --- | --- | --- |
| 9 | Loosening refused unless open | A looser governed threshold is silently absorbed to the stricter; no `open` on thresholds; no error naming both goals. |
| 13 | Blocks named after the binding goal | Blocks name the measure key; the binding goal is tracked in the resolution but never reaches the result. |
| 18, 23 | merge-tree; re-evaluate against a moved head | A change whose base is not the head is rejected as stale; nothing is carried onto the head. |
| 26 | Break-glass repair semantics | Repair is a self-declared flag that also exempts the bypassed holds, so a repair lands while still failing. |
| 33 | Self-scoring refused | The check looks on the aspire-goal's own chain, but lands live on the goals that serve it; operator judgments skip the check. |

Things it built that the original lacks: issuer-signed key certificates with
expiry; a land-time authority check on goal edits; lifecycle and next review
carried on records and visible from `read`; repair goals readable from their
override records; a runner allowlist; windowed signals rolled up every serves
edge.

### Goal changes after iteration 1

Where the reconstruction diverged because a goal was silent:

- **goal.unit**: owners may be a team or role; measure identity is (input, version, unit); results and blocks are named after the binding goal; due reviews are queryable.
- **graph**: "accepted" means present in the goal files in force; a looser governed bound is a resolution error naming both goals unless the inherited bound is open, for thresholds and choices alike.
- **submit**: a stale change is carried onto the current head (merge-tree) and that is the candidate, so stale evidence means unknown, not rejection; claims, checkpoints, observe and judgment are their own calls on the same record path; no expectation is invented; a land's expectation is the next review that read reports; a repair serves the repair goal and is checked under every hold; the engine holds a goal set in force that the harness replaces after a goal change lands.
- **records**: the certification states are named (certified, stale, failing, overridden, uncertified).
- **claims**: release deletes the ref if unchanged; a land naming its scope completes the claim.
- **git.truth**: the store's writes are enumerated with release; workspace = branch, change = commit, merge-tree for moved heads; bare or server-side repos; the memory store's state is a set of files and a change a patch.
- **judges**: the harness supplies the judge's revision; whoever landed the head, found on the chains of goals that serve the aspire-goal, may not judge it as runner or operator.
- **series**: each signal is defined in the design's words; a goal without a workspace reads series from the workspaces it governs.

Where it diverged although the goal was clear, the goal stays (a 7-day default
expectation, a `repair: true` flag).

## Splitting the judge

One judge asked about several qualities reports the weakest, which is why the
original and iteration 1 tied at 4 / 5. `code.story` is now a statement served
by four judged goals with five named rungs each. Four fresh judges, one per
quality, scored both codebases side by side as unlabeled A and B.

| Judge | Asks | Original | Iteration 1 |
| --- | --- | --- | --- |
| code.narrative | Does the entry point's order explain every module, to the end? | 3 | 4 |
| code.essential | Is anything extra or said twice? | 3 | 2 |
| code.focus | Does each module have one job; does the engine stay a coordinator? | 4 | 3 |
| code.fidelity | Is the file list the design's table of contents? | 4 | 3 |
| **Total** | | **14 / 20** | **12 / 20** |

What the judges said, in brief:

- **narrative**: the original's stated order omits five files and seven pieces are used before they are introduced, chiefly `Context`, which every operation from `claim` onward writes through but only the engine constructs. The rebuild lists all twelve files, each importing only earlier ones, with one forward reference.
- **essential**: both bypass their own helpers and parse decisions back out of strings. The original: `landed` bypassed five times, `short` seven, a release outcome encoded as a `why` prefix, the measure key split apart in `series`. The rebuild: eight helpers bypassed, four verbatim copies of one return literal, parent goals parsed out of repair ids.
- **focus**: the original's engine is 180 lines of delegation; its misplacements are the override queries living in the write path and imported by `read` and `signals`. The rebuild's engine is 756 lines holding the queue, a renderer, a graph walk, claims, judgment and certification.
- **fidelity**: every design concept has a module in the original, docked for four helper files the design does not name. The rebuild merged claims, submit and read into its engine and signals into series.

## Iteration 2

Run on November 1, 2026, from a snapshot of the current 21 goals, including
the reusable judge definition and goal-owned criteria. A fresh builder received
only `goals/`, without conversation history or access to the original. A separate
fresh evaluator reviewed the original snapshot and the finished reconstruction.
The builder received tooling help but no implementation or evaluation feedback.

**Outcome: a substantial working reconstruction, with feature gaps despite all
mechanical holds passing.** The independent behavioral review is the important
qualification to the passing build and tests.

### Mechanical holds

| Hold | Original snapshot | Reconstruction |
| --- | --- | --- |
| api.surface | pass | pass |
| publishable | pass | pass |
| deps.none | pass (0) | pass (0) |
| build.typecheck | pass (0 errors) | pass (0 errors) |
| build.tests | pass (42) | pass (51) |

The reconstruction also imports and resolves all supplied goals unchanged.
See [trusted measurement](iteration-2/measurement.json) and the
[builder's assumptions and validation](iteration-2/builder-report.md).

### Feature evaluation

Independent public-API probes: **21 pass, 4 fail, 1 capability gap, and 1
specification ambiguity**. The historical closeness checklist scores **28 / 34**;
this is partial-credit semantic comparison, not a percentage of requirements
implemented or a reliability score. Some historical checklist wording is stricter
than the current supplied goals; the evaluator marks those differences explicitly.

Demonstrated behavior includes stale-base carry-forward and candidate-bound
evidence in both stores, real Git ref transactions and claims, repair-only freeze
with failing repairs still gated, certification/observation, signed records,
shared judge criteria, and transitive self-scoring refusal.

Four independent failures:

- A hold can read judgment-backed input instead of refusing it.
- A single memory-store transaction can append two records with the same previous
  tip to one chain, breaking the chain; competing separate transactions work.
- Multi-goal submissions check the union of holds but leave the secondary target's
  own record chain empty.
- An agent's `onBehalfOf` accepts another agent identifier instead of requiring
  a named person.

The approval capability gap is signer-specific enforcement: a generic approval
check can accept a runner's attestation without checking the designated person.
The goals do not require a helper with any particular name. Expired-claim landing
is reported as an ambiguity: the goals allow anyone to release an expired claim
but do not explicitly prohibit its holder from landing before that release.

The original is not a perfect oracle. Independent baseline probes reproduced
concurrent record-chain corruption, unauthorized checkpointing, missing landed
review-date updates in read/due, and an unrecorded land after record-write failure.
The reconstruction improves all four tested scenarios, although its separate
batch-record defect remains.

See the [full feature checklist](iteration-2/checklist.md),
[probe results](iteration-2/probe-results.json), and
[independent evaluation](iteration-2/reconstruction-judgment.md).

### Code quality (separate from feature correctness)

| Rubric | Original snapshot | Reconstruction |
| --- | --- | --- |
| Narrative | 3 | 4 |
| Essential | 3 | 3 |
| Focus | 4 | 3 |
| Fidelity | 3 | 5 |

These are independent evaluator rubric judgments, **not executions of the
goal's pinned judge model**. They are a new assessment of the current snapshot,
not a continuation of the earlier blinded scores.

### Artifacts and next iteration

[Reproduction instructions and source archives](iteration-2/README.md) preserve
both snapshots, the runnable probes, and the reports. The working reconstruction
was built at `/private/tmp/agrestic-reconstruction-2.c5MQjx`; the archives survive
temporary-directory cleanup. Existing implementation files and goals were not
edited as part of this experiment.

No goal refinements were applied in this run. Judgment gating and person
accountability already have explicit requirements. Claim expiry semantics and
per-target history for multi-goal submissions deserve clarification before a
future goals-only run. Store chain integrity and named approval enforcement need
stronger independent conformance checks; a count of self-written passing tests
does not establish them.

## Iteration 3

Run November 1, 2026, after refining six goals from iteration 2's findings.
The [refinement rationale](iteration-3/goal-refinements.md) and
[exact goal diff](iteration-3/goal-refinements.diff) distinguish clarifications
from the new expiry decision. Approval policies now bind verified signer
identities; agent accountability must resolve to a trusted person; batches must
preserve chain integrity; every submit target gets atomic signed history; and
expired claims cannot authorize checkpointing or landing. The test goal names
these conformance cases. The existing judgment-gating prohibition was retained,
with a test expectation added.

A new fresh-context builder received only the revised goals. A separate fresh
evaluator prepared its plan before seeing the frozen artifact. The builder saw
no prior implementation or evaluation reports. The evaluator used the original
snapshot as context, not as a correctness oracle. The original
engine was not modified to implement the stronger requirements.

### Build and mechanical holds

All five holds pass: API surface, publishable package, zero runtime dependencies,
zero type errors, and **47 passing shipped tests**. The revised original baseline
still passes its 42 tests; that does not establish compliance with the stronger
statements. Supplied goal files remained unchanged in the reconstruction, and
their imports typecheck against its package.

### Independent behavior

**24 grouped probes: 17 pass, 7 fail.** The current-goal-aware feature checklist
scores **28.5 / 34**. Neither the raw probe counts nor checklist totals should be
treated as controlled improvement percentages: the two runs use different APIs,
test groupings and rubric interpretations.

Demonstrated fixes for iteration 2's gaps:

- Designated-person approvals reject other people, runners, forged claims and
  evidence for the wrong candidate.
- Unknown or nonperson accountable identities are refused across write paths.
- Both stores refuse invalid same-chain batches, preserve state on failure, and
  permit only one competing writer from a shared tip.
- Multi-goal submissions produce signed records on every target, enforce the
  union of holds, recover prior outcomes on retry, and roll back head, records
  and claim completion together on failure, including an actual Git lock failure.
- Exact-expiry checkpoint/land checks and replaced-claim guards work. The stricter
  Git commit-boundary expiry requirement remains incomplete below.

Remaining or newly exposed failures:

1. A known judge-score input wrapped in a mechanical quantity can still gate.
   Direct judge-only holds are refused, but there is no enforceable judgment
   provenance contract. The evaluator separates the input namespace ambiguity
   from the demonstrated lack of that guard.
2. A Git subprocess delay can cross claim expiry after validation but before the
   actual ref commit, allowing a guarded landing after expiry.
3. Submit throws on a moved-head CAS conflict instead of retrying/rechecking it
   internally (a historical checklist expectation; the goal requires ordered
   evaluation against the actual head but does not explicitly mandate a retry loop).
4. Check can report a passing preview while submit refuses the same nonrepair
   work because an override has expired.
5. A serves cycle is accepted (the historical cycle-detection criterion).
6. A judged goal without a workspace omits its own judgment chain from the
   engine's series query.
7. A person can serve an expired repair goal while supplying another override,
   landing a repair whose original bypassed hold still fails.

Positive regression probes also demonstrate stale candidate evidence becoming
unknown, re-attested rebased work landing, genuine merge-conflict records,
shared-judge goal criteria, secondary-target/transitive self-scoring refusal,
and stale-to-certified observation of an unchanged head. Statistical signals and
other inspection-only conclusions are explicitly labeled in the checklist.

See [independent evaluation](iteration-3/reconstruction-judgment.md),
[feature checklist](iteration-3/checklist.md), and
[executed probe results](iteration-3/probe-results.json). Code-quality judgments
are separate from feature correctness and are not pinned-model executions.

| Code-quality rubric | Reconstruction |
| --- | --- |
| Narrative | 4 / 5 |
| Essential | 3 / 5 |
| Focus | 3 / 5 |
| Fidelity | 4 / 5 |

### Preserved artifacts

[Source archives and reproduction instructions](iteration-3/README.md) retain the
reconstruction, revised original baseline, goal delta, trusted measurements,
builder notes and independent probes. The working directory is
`/private/tmp/agrestic-reconstruction-3.lvCPc8`. The builder was frozen before
evaluation; no post-evaluation fixes or additional goal revisions were applied
within this iteration.

## Iteration 4

First of three further user-requested cycles using the goal-replay skill. The
[goal refinements](iteration-4/refinements.md) clarify known judgment provenance,
each edge relation's cycles, full eligibility preview, internal bounded retries,
repair re-bypass and workspace-less judgment history. The user explicitly chose
claim expiry at a serialized authorization point while ref locks are held;
completion after that point may cross expiry. This supersedes iteration 3's
commit-visibility deadline, rather than retroactively passing its old behavior.

Fresh builder, goals-only input; fresh evaluator, frozen artifact. Trusted
measurement passes all five holds with **32 shipped tests** (minimum 20 met;
target 40 not met). The original's baseline remains 42 passing tests. Executed
assertions under the shared **C01–C20 all pass**. Some groups have untested portions,
explicitly marked in [case results](iteration-4/case-results.json); this is not
exhaustive coverage. Across 25 probe groups, 23 pass and two additional groups fail.

- **X01, clear goal ignored:** judge/operator records are partitioned into separate
  subjects, so their calibration is undefined rather than compared.
- **X02, clear goal ignored:** requesting an artifact measure's series includes an
  unrelated judgment score, contaminating its quantities/trend.

A prototype evaluator assertion about a specific criteria-revision record shape
was withdrawn. Historical criteria provenance is a clarification opportunity,
not an iteration-4 failure. Existing calibration/series requirements are retained;
iteration 5 adds conformance cases for them and clarifies historical provenance.

Real Git probes demonstrate locked pre-commit authorization: expiry before the
callback aborts unchanged, expiry afterward permits completion, and a competing
claim replacement is blocked while locks are held. Other executed checks cover
judgment wrappers, cycles, signed multi-target outcomes, write-failure rollback,
concurrent fresh-candidate retry, freeze/repair previews and stored own judgments.

Evaluator quality scores: narrative **4**, essential **4**, focus **3**, fidelity
**5** out of five. These are separate rubric readings, not pinned-model runs.
Statistical coverage, goal-change authority and some broader API combinations
remain inspection-only or untested. See [evaluation](iteration-4/evaluation.md),
[trusted measurement](iteration-4/measurement.json),
[source archive](iteration-4/reconstruction.tar.gz), and
[shared reproduction instructions](replay-4-6/README.md). Frozen working directory:
`/private/tmp/agrestic-replay-456.ocWVeY/reconstruction4`.

## Iteration 5

Second of the three further requested cycles. Existing calibration and series
requirements were retained after iteration 4's implementation failures; the test
goal adds focused conformance expectations. The only new contract clarification
requires a judgment's evaluated statement/criteria snapshot or immutable revision
reference, separate from the judge-definition revision. See
[refinement rationale](iteration-5/refinements.md) and
[exact delta](iteration-5/goal-refinements.diff).

Fresh builder, goals-only input; separate fresh evaluator after freeze. All five
trusted mechanical holds pass with **48 shipped tests**. The builder also packed
the package and ran an isolated typed/runtime consumer. Independent probes pass
the **exercised portions of C01–C23**; broad cases have explicit partial-coverage
notes. This is not an exhaustive conformance result or a completeness percentage.

Calibration now produces separate judge/operator and operator/operator agreement,
with other goals/subjects/revisions isolated. Selected mechanical series exclude
unrelated quantities and judgments. Historical judgments retain the old statement
and criteria after updates. Actual Git transaction probes verify held ref locks,
rejection before authorization expiry, and permitted completion after authorization.
The inherited safety/regression cases also pass their bounded assertions.

No material wording gap was reproduced. Statistics, signals, ownership/adoption
and some broader concurrency combinations remain inspection-only or untested.
The evaluator recommends a fresh unchanged-goal replay rather than more prose;
iteration 6 therefore receives byte-identical goals.

Separate evaluator quality judgments: narrative **4**, essential **3**, focus
**4**, fidelity **5** out of five; no pinned judge model was executed. See
[evaluation](iteration-5/evaluation.md), [case results](iteration-5/case-results.json),
[trusted measurement](iteration-5/measurement.json),
[source archive](iteration-5/reconstruction.tar.gz), and
[reproduction instructions](replay-4-6/README.md). Frozen working directory:
`/private/tmp/agrestic-replay-456.ocWVeY/reconstruction5`.

## Iteration 6

Final cycle of the three requested further replays. Goals are **byte-identical to
iteration 5**, verified by the input manifests. A new builder received no prior
implementation or evaluation evidence. This is the repeatability check required
before any convergence claim; see [rationale](iteration-6/refinements.md).

All five trusted holds pass with **37 shipped tests** (minimum met; target 40 not
met). Build, supplied-goal typecheck, packing and consumer checks pass. A separate
fresh evaluator attempted all C01–C23 cases: **22 pass their bounded assertions;
C21 fails**. Actual Git locked authorization before/after expiry, calibration
separation, and preservation of historical statements/criteria pass.

The C21 failure is specific: judgment records store different judge-definition
revisions, but the series selector accepts only judge id, drops revision identity
from points, and pools them into one smoothed trajectory. The independent example
combines revision scores 1 and 5 into 3. Mechanical measure selection correctly
excludes unrelated judgments. The missing revision partition violates the existing
judge identity/series requirements, so it is an implementation failure rather than
an excuse to weaken acceptance or add redundant wording.

Separate evaluator code-quality scores are **4/5 for all four rubrics**. These are
not pinned-model executions. Coverage is bounded: statistical confidence, broader
signal behavior, ownership/adoption integration, and other untested combinations
remain explicitly limited. The three-cycle budget is complete and **convergence
is not established**. No post-evaluation fixes or fourth cycle were performed.

See [evaluation](iteration-6/evaluation.md), [case results](iteration-6/case-results.json),
[trusted measurement](iteration-6/measurement.json),
[source archive](iteration-6/reconstruction.tar.gz), and the
[three-cycle comparison](replay-4-6/results.md). Frozen working directory:
`/private/tmp/agrestic-replay-456.ocWVeY/reconstruction6`.

## Iteration 7

First of three further user-requested cycles focused on judge-revision isolation,
using the updated goal-replay workflow. The existing identity/series requirements
remain unchanged; the test goal names revision selection and contamination
invariance through public analysis. See [refinements](iteration-7/goal-refinements.md).
A shared executable semantic suite was frozen before candidate execution; only
API adapters change across iterations 7–9. It includes inherited C01–C23 and
focused R01–R04. The original was separately evaluated, not treated as an oracle.

Source was archived and hashed before evaluation, then extracted freshly for the
trusted harness. All five holds pass with **48 shipped tests**. All **27 bounded
shared cases pass**, including exact revision selection, unchanged derived views
when another revision is added, calibration separation, and real Git reopening
with interleaved records. Some individual boundaries remain partial and are
explicitly documented. The original behavioral baseline is 15 pass, 9 fail,
1 unsupported and 2 untested under this suite; its five mechanical holds still pass.

A separately labeled **X01 fails**: after three signed public judgment writes,
public goal-series analysis of those judgments produces a ratchet `{min: 2}`.
The tested goal legitimately combines a mechanical artifact hold and an
independent judge; the selected analysis is explicitly judgments. This ignores
the existing rule that judgments never ratchet. Iteration 8 retains the rule and
names the missing conformance expectation. Statistical interval limitations are
inspection/author-disclosed, not an independently validated statistical result.

Evaluator rubric scores: narrative **4**, essential **4**, focus **3**, fidelity
**4** out of five, separate from feature evidence and not pinned-model runs.
No full convergence claim follows from the bounded 27-case pass. See
[evaluation](iteration-7/reconstruction-judgment.md),
[shared results](iteration-7/probe-results.json),
[extra result](iteration-7/extra-material-result.json), and
[artifacts/reproduction](iteration-7/README.md).

## Iteration 8

Second of the three cycles focused on judge revision isolation. The existing
revision/series requirements and the fixed executable shared suite remain unchanged.
The test goal adds the signed-judgment-to-public-series no-ratchet case exposed by
iteration 7; this names a conformance expectation for an already explicit rule,
not a new API or architecture. See [refinements](iteration-8/goal-refinements.md).

Fresh builder and fresh evaluator; source archived/hashed and extracted afresh
before measurement. All five trusted holds pass with **35 shipped tests** (minimum
20 met; target 40 not met). All **27 bounded shared cases pass**, including
R01–R04. Separate **X01 passes**: judgment-selected ratchet is null, while a
mechanical control produces a proposal of 3. Same shared suite/runner hashes as
iteration 7; the API adapter changes, not semantic assertions.

Independent C10 uses an actual Git target-ref lock failure and verifies unchanged
workspace, both target histories and claim. C12 exercises both-store transaction
and claim guards, prepared Git locks, pre-authorization exact expiry rejection,
stale replacement CAS, and allowed expiry crossing after authorization. Detailed
coverage notes retain limits around engine-specific races and replacement during
prepared locking; pass is not exhaustive coverage.

Inspection finds signal and wider-history limitations: stalled computation omits
target options; drift does not require all serving holds to pass; sizing/follow-up
are under-scoped; override age is missing; governed same-judge histories may pool
goals. These concern existing requirements and are not independently reproduced
failures in this bounded suite. No wording refinement is warranted from them.
Iteration 9 therefore uses byte-identical goals as a repeatability check.

Evaluator rubric scores: narrative **4**, essential **4**, focus **3**, fidelity
**4** out of five; separate from features, not pinned-model executions. See
[evaluation](iteration-8/reconstruction-judgment.md),
[shared results](iteration-8/probe-results.json),
[extra result](iteration-8/extra-result.json), and
[artifacts/reproduction](iteration-8/README.md). No claim of full convergence.

## Iteration 9

Final cycle of the three requested judge-revision-focused replays. Goals are
byte-identical to iteration 8; both builder and evaluator are fresh. Frozen source
was archived/hashed, freshly extracted, checked against the input manifest and
measured. All five trusted holds pass with **30 shipped tests** (minimum met;
aspirational target 40 not met). The fixed shared suite has **27 bounded passes**;
focused R01–R04 pass, including native derived-analysis invariance and actual Git
reopening. Separate **X01 passes**: signed judgment analysis has no ratchet, while
an equivalent mechanical control proposes 3.

An initial C12 adapter conflated a failed transaction with its subsequent engine
retry. The authorization-failing transaction rolls back unchanged; a fresh retry
then legitimately records rejection with no land or claim mutation. The adapter
was corrected to capture the failed transaction immediately, preserving the later
rejection in raw observations. Suite expectations and candidate source did not
change. This is an evaluator-scope correction, not a weakened goal. Memory boundary
injection was executed; Git lock lifetime was inspected for this case, while R04
exercised actual Git history reopening.

Inspection suggests ordinary target-only quantities are omitted from measurement;
this was not independently reproduced. A forecast with two identical date
endpoints was observed; the evaluator labels its interpretation ambiguous rather
than asserting a proven safe range. Broader statistics, signals and authority
integration remain limited evidence. Thus the requested judge-revision isolation
is repeatable in the bounded suite, but **full-project convergence is not claimed**.

Evaluator quality judgments: narrative **4**, essential **4**, focus **3**, fidelity
**4** out of five; these are not pinned-model executions. The authorized three-cycle
budget is complete. No fourth run, coached source repair, or post-run weakening of
goals was applied. See [evaluation](iteration-9/reconstruction-judgment.md),
[shared results](iteration-9/probe-results.json),
[extra result](iteration-9/extra-result.json),
[artifacts/reproduction](iteration-9/README.md), and
[three-cycle comparison](replay-7-9/results.md).

## Iteration 10

One new full replay of the current goals, requested November 4, 2026. The current
bundle differs substantially from iteration 9; this is not an unchanged-input
repeatability test. A fresh builder received only the hashed goals (excluding
repository-specific tests), and a separate fresh evaluator planned before seeing
the frozen reconstruction. Isolation was instruction-only on a shared filesystem.
The original implementation and live goals remain unchanged.

The frozen reconstruction passes all **16 trusted mechanical holds** and **105
shipped tests**. The original passes the same holds and 126 tests. The unchanged
stable semantic suite has **27 bounded candidate passes**; original baseline has
25 passes and C12/C14 untested. Candidate race probes execute those two cases,
which is improved evidence coverage rather than proof of product superiority.

Additional probes find **two clear implementation failures**: X18 emits a
single-date forecast as identical range endpoints; X19 suppresses drift when a
statement-only goal also serves the judged goal, despite all actual serving holds
passing. Seven additional cases pass, including target-only quantity recording
and stalled rollup (X10/X11), which fail on the original. Original X19 passes;
original X18 was not rerun. Case-specific coverage limitations remain in the
independent judgment, including actual Git multi-target write-failure rollback.

**X01 is ambiguous under the current bundle.** Public judgment-selected analysis
produces a mechanical ratchet proposal. The historical evaluator case forbids
this, but the current goals no longer explicitly do; “never gate” does not by
itself prohibit an advisory proposal. Coordinator review caught that mismatch and
the evaluator corrected the initial failure classification. The observed output
is retained. A proposed next-cycle series clarification restores the historical
mechanical-only ratchet intent in `iteration-10/goal-refinements.diff` and
`next-series.ts`; it is not retroactively applied to frozen inputs or the live
repository goals.

| Quality rubric | Independent evaluator score / 5 |
| --- | ---: |
| tests.faithful | 3 |
| code.fidelity | 5 |
| code.narrative | 3 |
| code.focus | 4 |
| code.essential | 4 |
| code.cost | 1 |

These are source-based evaluator judgments, not pinned-model runs. Cost concerns
include common history scans and quadratic analysis. Multi-week external pilot
objectives and broad statistical calibration remain untested.

The reproduction script was executed on fresh archive extractions and reproduced
the evidence. This single authorized cycle is complete; no convergence claim and
no coached repair. The demonstrated failures already have clear requirements, so
adding more prose would not fix them. See [artifacts and reproduction](iteration-10/README.md),
[independent judgment](iteration-10/reconstruction-judgment.md),
[quality review](iteration-10/quality-rubrics.md), and
[refinement rationale](iteration-10/goal-refinements.md).

## Iteration 11 — clarified-goals replay (2026-11-04)

Fresh builder/evaluator with goals-only instruction isolation; original source preserved. Inputs clarify mechanical-only ratchets (X01, ambiguity resolved effective11), nonzero-width forecast ranges (X18), and statement-only serving goals in drift (X19). See [input rationale](iteration-11/goal-refinements.md).

| Evidence | Original | Reconstruction |
| --- | --- | --- |
| Mechanical holds | 16 pass | 6 pass / 10 fail |
| Passing self-tests | 126 | 49 |
| Same stable C01–C23/R01–R04 | 27 pass | 27 pass |
| X01, X10–X16, X18–X23 | 12 pass; X10/X11 fail | 14 pass |

C12/C14 now execute public-store concurrency/expiry races on both implementations. X20 executes an actual Git update-ref failure and checks rollback/retry; X21 separates versions/units, X22 covers governed workspace history including Git reopen, X23 checks accountable identities. These are bounded cases, not a completeness score. Original X10/X11 remain defects, and its omitted-unit default selection is separately qualified. Iteration10 same-case X18/X19 failures now pass, while X01 is explicitly revised rather than retroactively relabeled.

Trusted mechanical failure is 52 acceptance entries lacking passing tagged self-tests. Separately, the builder discloses full-history scans that do not meet incremental code.cost goals. The [independent judgment](iteration-11/reconstruction-judgment.md), [quality rubrics](iteration-11/quality-rubrics.md) and [coverage map](iteration-11/coverage-by-goal.md) separate executed evidence from inspection and untested pilots. Quality values are evaluator judgments, not pinned judge executions.

[Fresh archive reproduction](iteration-11/reproduction-summary.json) confirms results and unchanged source. [README](iteration-11/README.md) lists artifacts and executable reproduce.sh. Clear implementation/test gaps need no new goal prose; continue fresh iteration12 on unchanged goals. Reliability is not established.


## Iteration12 — unchanged-goals replay (2026-11-04)

Fresh builder/evaluator received byte-identical goals to11. Original16 mechanical holds pass; candidate6pass/10fail because36 entries lack own passing tagged tests despite67 passing tests. Both pass all27 stable cases. Candidate passes14extras; original X10/X11 fail. [Fresh archive reproduction](iteration-12/reproduction-summary.json) matches and source hashes are unchanged.

Same-case behavioral results agree with11, including actualGit rollback, claim/head/record races, version/unit separation, governed histories and accountability. This demonstrates bounded repeatability, not complete recreation: missing demonstrations, history-scan cost and partial tests.faithful evidence remain. [Independent judgment](iteration-12/reconstruction-judgment.md), [rubrics](iteration-12/quality-rubrics.md), [coverage](iteration-12/coverage-by-goal.md) and [README/reproduction](iteration-12/README.md) retain limits separately.

Original default selection silently combines incompatible units; both fresh11/12 instead select current identity. Because omitted-selector behavior was not explicit, cycle13 clarifies series.measure-only with a choice of selecting current complete identity, public separation, or explicit ambiguity refusal. New X24 effective13; prior statuses unchanged. Other failures are clear requirements and receive no added prose. One final fresh cycle follows within cap; reliability not established.

## Iteration13 — default-selection clarification; three-cycle cap (2026-11-04)

Input series.measure-only now states omitted version/unit selectors must resolve current complete identity, publicly separate identities, or refuse ambiguity. Same goal/entry IDs; new X24 effective13. Rationale: original silently pooled incompatible units while fresh11/12 validly selected current identity. General non-pooling intent existed, but default outcome was unspecified. Goal tests, strict typecheck and original126-test suite pass after clarification; original engine unchanged.

| Evidence | Original | Reconstruction |
| --- | --- | --- |
| Mechanical holds | 16pass | 16pass |
| Passing self-tests | 126 | 105 |
| Same stable cases | 27pass | 27pass |
| Same extras | 12pass; X10/X11fail | 14pass |
| New X24 | fail | pass |

[Fresh archive reproduction](iteration-13/reproduction-summary.json) confirms candidate all42 bounded cases and mechanical pass, baseline X10/X11/X24 defects, and unchanged source. [Independent judgment](iteration-13/reconstruction-judgment.md), [quality rubrics](iteration-13/quality-rubrics.md), [all105-test audit](iteration-13/test-tag-audit.md), and [coverage map](iteration-13/coverage-by-goal.md) distinguish passing tags from faithful/full demonstration. Historical processing costs remain a clear code.cost shortfall; some tests assert only partial conditions or fail for the wrong reason. No pinned judge or operational pilots ran.

The three-cycle cap is reached. Cycles11/12 show bounded behavioral repetition on unchanged inputs despite mechanical and cost gaps. Cycle13 improves mechanical evidence on clarified inputs but has no subsequent unchanged-input confirmation and still has qualitative required gaps. Reliable complete recreation/convergence is **not established**; adding more goal prose for clear requirements is not justified. [Series comparison](replay-11-13/comparison.md) preserves same-case movement and limitations; [README](iteration-13/README.md) provides reproduction.

Final series evaluator rubrics (separate from executed tests; pinned judge not run):

| Cycle | narrative | essential | focus | fidelity | cost | tests.faithful |
| --- | --- | --- | --- | --- | --- | --- |
| 11 | 4 | 4 | 4 | 4 | 1 | 3 |
| 12 | 4 | 4 | 4 | 4 | 1 | 3 |
| 13 | 4 | 4 | 3 | 4 | 1 | 3 |

## Iteration14 — continued package conformance; cost verified, test gaps reproduced (2026-11-04)

The user explicitly superseded the prior three-cycle cap: “Keep going beyond the three-cycle cap. Address the remaining cost and test-quality gaps, then run fresh reconstructions until the unchanged goals reliably produce a fully conforming Agrestic.” Scope was confirmed as “Package conformance; report pilot milestones separately”. Convergence requires a complete package pass followed by another independent fresh pass from unchanged goals. No background automation or live-pilot evidence is fabricated.

Inputs clarify actual work accounting and causal test evidence in existing code.cost/tests.faithful judged goals and rubrics. Current-state operations must not scan/copy verified history; cold reconstruction, explicit full-history output and selected analytics are separately accounted by required input/output. Negative fixtures need valid controls, and executable mutations must fail the named unchanged shipped tests for the intended observable condition. Existing clear failures are implementation omissions; these evidence examples do not prescribe algorithms or add a new gating judge. All other iteration13 behavioral contracts remain unchanged. See [rationale/diff](iteration-14/goal-refinements.md).

| Evidence | Original | Reconstruction14 |
|---|---|---|
| Trusted mechanical holds | 16 pass | 16 pass |
| Runtime self-tests | 126 pass | 119 pass;111 tagged |
| Fixed C/R/X semantic cases | 39 pass; X10/X11/X24 fail | 42 pass |
| New K01–K07 total-work/invalidation | Explicitly untested | All pass |
| New finite F causal campaign | Explicitly untested | 36 executable faults:27 credited kills,8 observable survivors,1 noncredited contract check |

The trusted reporter initially missed candidate runtime `PASS`/`FAIL` event titles. Raw results are preserved; a narrow documented adapter to the extracted trusted runner recognizes those events through the existing tag/failure checks. The same adapted runner passes the original. Candidate source and tests were not repaired.

Independent counters cover retrieval, decoding, signature checks, loops, native array/Map/Set iteration, object spread/rest/enumeration, cloning and JSON serialization. Memory and real Git histories64/256/1024/4096 preserve equal relevant state, changes and outputs; all six warm operation families have identical counts. Cold rebuild, Git reopen, external suffixes, definition reload and valid nonextending-chain refusal also pass. A separate behavior-preserving prefix-scan mutant makes counters grow at64/256, confirming sensitivity. See [cost evidence and scope](iteration-14/reconstruction-judgment.md).

Eight executable faults survive their named shipped tests despite independent controls showing the intended violation: calibration revision separation; workspace-less own judgments; fresh measurement on concurrent retry; multi-target atomic rollback including claim/evidence; historical acceptance snapshots; rejected-result retention; claim preservation on duplicate append refusal; trusted engine identity. One additional failing mutant is not credited because its control did not demonstrate a required non-pooling violation. [Classification](iteration-14/gap-classification.md), [mutation evidence](iteration-14/mutation-results.json), [controls](iteration-14/mutation-controls.json) and [full tag/clause inventory](iteration-14/test-tag-inventory.md) preserve these distinctions. Unmutated clauses are not silently declared causally complete.

Quality scores are separate evaluator judgments, not pinned-model executions: narrative4, essential4, focus5, fidelity5, cost4, tests.faithful3. The old stable42 cases and cost requirements pass, but faithfulness failures prevent package conformance. Fresh archive reproduction includes all evidence families; a shell bookkeeping interruption was recovered through immutable remaining-stage commands, preserving the initial nonzero exit and stage/hash equivalence instead of claiming an uninterrupted run. See [README](iteration-14/README.md) and [reproduction summary](iteration-14/reproduction-summary.json).

No goal ambiguity was found. Goals remain unchanged for fresh iteration15; its builder receives no prior findings, code or evaluator tests. Original implementation and prior artifacts remain intact. [Continued series comparison](replay-conformance/comparison.md) tracks the active work; no convergence claim is made.
