# Apply the ten-cohort experiment findings

## Evidence and priorities

The final coached artifacts passed 328/328 shared checks, but only Memcached passed from goals alone. Across all ten cohorts, 16/40 initially failing runs passed the final shared corpus, versus 32/40 under their original gates. Five repair regressions occurred. Scope adjudication also reversed between reviews of identical goals. See [the experiment report](../testbed/standalone-iterations/REPORT-up-to-10.md).

Keep the executable repair-check handoff and independent acceptance checks. The next implementation priority is stable scope adjudication, not more prompt text or more requirements. A passing probe establishes a behavioral difference; it does not by itself establish that the difference is required.

## Implement now: portable scope-decision history

1. Add an opt-in, versioned scope ledger to the standalone harness. Bind decisions to the exact goals bundle and acceptance entry, an explicit tested expectation, disposition, rationale and provenance. Separate ambiguity, exclusion, probe assumptions and original defects; a bad probe must not permanently exclude a valid behavior. Validate identities and reject stale or malformed imports.
2. Snapshot imported history as immutable run input. Give it to reviewers and scope adjudication, never goals-only builders. Export accumulated decisions for another run without editing earlier records. Resume must use the same snapshot and detect tampering.
3. Carry stable expectation identifiers across reviews and probe rewrites. Do not pretend hashes can detect arbitrary semantic paraphrases. Require reviewers to map findings to existing expectations or explicitly justify a new one. Document this boundary and handle unresolved mappings conservatively.
4. Prevent silent reversals: a finding conflicting with an existing ambiguous/excluded decision cannot become a repair request or acceptance gate without an explicit, linked reconsideration. Preserve prior decisions, the proposed revision, reasons and evidence. A reviewer cannot silently approve its own reversal; use a separate adjudication step or a reviewed input revision. Keep unresolved conflicts quarantined and visible in reports, with no convergence claim.
5. Integrate the history into the cohort carry-forward helper so the next fresh run inherits decisions as well as probe programs. An existing retained gate that conflicts with imported scope history must be detected, not silently grandfathered or deleted. Preserve old configs and all historical experiment artifacts.
6. Document configuration, export/import, reconsideration and compatibility. Existing configurations without a ledger must retain their current behavior. Reports distinguish observed acceptance from unresolved scope conflicts; never rewrite historical scores.

## Proof and acceptance

- Add end-to-end two-run fixtures: first reviewer quarantines a batch expectation; a fresh reviewer proposes an explicit batch finding against unchanged goals; the second run preserves the conflict rather than silently admitting it.
- Demonstrate explicit reconsideration with linked provenance, a corrected probe assumption that does not change scope, and unrelated expectations under the same acceptance entry remaining independent.
- Cover stale goal hashes, invalid references, duplicate/conflicting identities, ledger mutation, interrupted/resumed execution and builder isolation.
- Test existing no-ledger configurations and installed-package use. Run the relevant harness/helper suites. Use synthetic command adapters for deterministic evidence; do not label these as live Terra/Sol proof.
- Read historical Kanboard evidence as calibration input, without altering old verdicts or using it to decide the disputed obligation automatically.

## Follow-on experiments, after this implementation

Run a small fresh live cohort to verify consistent cross-run scope decisions before spending on another large series. Measure goals-only success, coached repair success, regressions and unresolved scope separately. Compare repair strategies on identical failed artifacts and a predeclared common corpus; current results do not isolate a causal prompt effect. Expand or replace the easy Memcached slice and add stronger stateful/protocol and browser checks. Preserve a genuinely future holdout, since the retrospective shared corpus is adaptive.

No additional ten-cohort campaign, goal edits, historical artifact rewrites or automatic resolution of disputed requirements is part of this implementation. Leave unrelated workspace changes untouched. Commit/merge is a separate final integration action after review and validation.

## Implementation checkpoint

Implemented as harness 0.5.1 with `scopeLedger`, `scope-export` and `scope-revise`.
Reconsideration uses a reviewed input revision rather than another automatic
model call. Ledger records carry explicit expectation identities, immutable goal
file hashes, dispositions, previous-record links and source/reviewer/evidence
provenance. Scope conflicts are quarantined and reported separately from observed
acceptance. Invalid mappings block evidence completion. Probe-assumption and
original-defect observations are nonbinding; failing on the original is recorded
separately without automatically declaring an upstream defect.

The cohort helper carries enabled history and rejects contradictory/unmapped
retained gates. No legacy cohort is silently migrated. The batch runner also pins
the new helper module dependency. The implementation deliberately does not claim
semantic paraphrase detection or authenticated revision identities.

Validation and preserved installed-package evidence are in
[scope-ledger-proof-v2](../testbed/scope-ledger-proof-v2/README.md): 44 harness tests,
26 helper/comparison tests, twelve installed-ledger tests, and three preserved
cross-run/revision proof tests pass. No live model campaign, goal edits, historical
rewrites or commit/merge was performed by the implementation subagent.

Review found that a later nonbinding observation could hide an unresolved conflict
in 0.5.0. Version 0.5.1 derives a persistent conflict latch from the full history,
rejects unreviewed binding resets on import, and requires string expectation IDs.
The original proof-v1 and runtime remain immutable; proof-v2 supersedes their
implementation claim and includes the cross-run regression case.
