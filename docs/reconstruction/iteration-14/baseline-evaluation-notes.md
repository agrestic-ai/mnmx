# Original baseline disposition

Executed on the frozen original snapshot: trusted mechanical16-hold measurement (all pass), shared C01–C23/R01–R04, extra X01/X10–X16/X18–X23, and X24. The42 semantic cases give 39 passes and 3 reproduced defects: X10 target-only quantity results absent; X11 stalled rollup missing; X24 incompatible default units pooled. Requirement failures reproduced; original behavior was never used as the oracle.

**K01–K07 and F01–F06 were not executed on the original.** No original operation-wide cost instrumentation or unchanged-original-test mutation adapter was built in this iteration. These new-case baseline statuses are explicitly **untested**, not pass, not inspection, and not implied by the 42-case baseline. Their detailed executed evidence and conclusions apply to candidate 14 only. This limitation does not hide or excuse candidate 14's independently established tests.faithful failure.

The evaluator-only cost sensitivity mutation is a separate control, not an original-baseline result and not a candidate defect. It adds redundant full-prefix retrieval while preserving returned state. At retained histories64/256, counters show growing retrieval/cloning/traversal while outputs remain unchanged, demonstrating that the instrument can detect the targeted regression.
