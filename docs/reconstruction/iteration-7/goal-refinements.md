# Iteration 7 input refinement

Classification: iteration 6 ignored an existing requirement. Judge identity is
id plus definition commit; series are keyed by that identity. Those requirements
remain unchanged. The test goal now names a focused conformance scenario: same
judge id at two commits, exact revision selection, and invariance of a selected
analysis when other-revision records are added. It also calls for the public
goal-series path, workspace-less goals and revision-scoped calibration.

This closes an evidence gap without prescribing an API name, storage key or
implementation. The builder receives only the resulting goals, not prior code,
reports, acceptance cases or probes. The evaluator-only R01–R04 cases extend the
stable C01–C23 inventory. User-approved claim authorization under held ref locks
is preserved unchanged.
