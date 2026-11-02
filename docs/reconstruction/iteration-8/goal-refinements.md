# Iteration 8 input refinement

Iteration 7 passes all 27 bounded shared cases, including the four focused
revision-isolation cases. Keep those requirements and the frozen shared suite
unchanged.

Extra X01 reproduced a separate clear requirement violation through signed
judgment writes and the public goal-series API: the selected judgment analysis
returns a mechanical ratchet proposal. The existing rule in judges that judgments
never ratchet is retained. The test goal names this public-path conformance case,
including a goal that legitimately combines a mechanical hold and an independent
judge, so passing mechanical controls cannot conceal the judgment failure.

This closes an evidence gap without prescribing field names or implementation.
The builder gets only the resulting goals, with no prior source, probe or report.
No wording change is made for author-disclosed statistical limitations; those
remain explicitly limited evidence rather than an excuse to relax the goal.
