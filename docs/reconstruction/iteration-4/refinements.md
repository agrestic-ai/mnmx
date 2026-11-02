# Goals supplied to iteration 4

Based on iteration 3's independent evidence, before a fresh builder:

- **Judgment gating:** retain mechanical-only gating and make input provenance
  explicit. Known judgment sources, including reserved `judge:` and `judgment:`
  names, cannot be made mechanical by callbacks. The harness remains responsible
  for truthful source classification; arbitrary payload meanings are not inferred.
- **Graph:** explicitly reject cycles within each separate edge relation, without
  falsely treating legitimate opposite cross-kind edges as cycles.
- **Submit:** clarify check-as-preview to include freeze and claim policy; require
  bounded internal fresh-snapshot retry on concurrent head/tip movement. Keep the
  already-required passing repair rule and add the second-bypass conformance case.
- **Series:** explicitly include a workspace-less goal's own judgment records,
  alongside applicable records from governed workspaces.
- **Claims:** user chose validation at a serialized authorization point while
  transaction ref locks are held. Expiry before that point rejects; completion
  after authorization may cross expiry. The claim cannot be replaced between
  authorization and commit. Pre-lock checks are insufficient. This is an explicit
  approved contract change from iteration 3's strict commit-visibility deadline.
- **Tests:** name these behavioral cases without providing implementation or
  prior probe code to the builder.

Stable evaluator-only cases C01–C20 are in
`../replay-4-6/acceptance-cases.md`. Prior failures against clear requirements are
not excused or weakened to fit the previous reconstruction. Exact input changes
are in `goal-refinements.diff`; the goals-only manifest is `input-manifest.json`.
