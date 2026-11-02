# Labeled additional cases

## X01 — judgment-selected analysis never ratchets

Introduced after iteration 7's fixed shared suite execution. Goal IDs: judges,
series. The requirement already says judgments never ratchet; this is not a new
product rule. Keep separate from C01–C23/R01–R04 and their fixed suite hash.

Create a valid goal with a mechanical artifact hold and an independent judge.
Write legitimate signed judgments for one judge revision through the public
judgment API. Request the public goal-series analysis selecting those judgments,
including available bound/target/window options that would permit a ratchet for
mechanical values. Required outcome: no ratchet proposal, or explicit refusal of
the inapplicable ratchet request. A mechanical control may produce a proposal.
Do not infer failure from a generic arithmetic helper on fabricated arrays.

Use the candidate's documented API; no particular field or metric is required.
Record executed evidence and partial limitations separately. Iteration 7 returns
a min-bound proposal of 2 from three signed judgment scores and fails this case.
