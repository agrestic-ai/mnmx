# Independent evaluation plan — iteration 10

Prepared from the frozen goals and the stable evaluator suite before reading any candidate source or builder report. Candidate location is not yet supplied. Builder will receive no evaluation feedback.

## Stable cases

Run the unchanged `replay-7-9/shared-suite/suite.mjs` assertions and datasets through a candidate public API adapter. Preserve C01–C23 and R01–R04, all statuses and per-case limitations. The case specifications are `replay-7-9/acceptance-cases.md`. Record unsupported APIs and untested races honestly, without treating absence of a probe as success. A failed assertion is an implementation finding only after checking the candidate's documented API and reproducing its observation. Do not filter revision results in the adapter. R01–R04 must exercise the public selectors and actual persistent reopen. No original tests or fixtures enter probes.

Baseline: extract the frozen original snapshot to an isolated temporary directory; run the same suite with its existing original public API adapter. Dependencies may be generic tools only. The baseline establishes behavior, not normative expected values.

## Additional cases (separate from the stable suite)

- X01: public judgment-selected analysis must never propose a mechanical ratchet; signed public judgment records, with a mechanical control if available (judges.statement, series.ratchet).
- X10: target-only quantity is measured and recorded on land and observe; absent target evidence must not gate a hold-free submit. Its public series and gap use those stored results (goal.unit.facets, submit.repairs-unblocked, records.shape, series.statement).
- X11: a target-only goal with positive open gap and flat/negative velocity is stalled; improvement closes the gap; a statement-only parent receives its transitive child signal (signals.stalled, signals.rollup).
- X12: an overdue review and a landed expectation past due without observation appear in follow-up; observing clears the expectation and restores goal review (signals.follow-up, submit.expectation).
- X13: landed/rejected counts, rejection rate, hold-block frequency and open override age reflect actual records (signals.friction).
- X14: falling judgment scores with latest serving holds passing cause drift, with transitive rollup; failing latest serving hold prevents that specific drift predicate (signals.drift, signals.rollup).
- X15: claim estimate/hours-to-land and expired-unfinished status are present in sizing (signals.sizing).
- X16: invalid owner, acceptance ids, target/check mismatch, lifecycle timestamp and ref-component validation are refused; valid team/role owners accepted (goal.unit).

Execute as many independent cases as the public API allows; report remaining cases explicitly as untested rather than manufacture a broad completeness count. Source inspection can identify a missing capability but is labeled separately. No candidate changes.

## Verification and quality

Record package build/typecheck/test evidence separately from behavioral equivalence. Inspect headless, zero-runtime-dependency, published entry/type surface, and meaningful test-to-acceptance mappings. Review tests.faithful, code.fidelity, code.narrative and code.focus using their frozen rubrics, with evidence and explicit evaluator-judgment status, never claim a pinned-model execution. Preserve raw command output and public observations. Deliver candidate-adapter.mjs, probe-results.json, raw.log, reconstruction-judgment.md and a separate quality-rubrics.md.
