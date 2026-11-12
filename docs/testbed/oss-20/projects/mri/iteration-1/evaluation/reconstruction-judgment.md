# Independent reconstruction judgment

ACCEPT against the stated scoped contracts: 11/11 stable probes and 3/3 independent extras pass. Extra X01 deliberately combines aliases and repeated values. The original archive loses the later value when repeated flags use different alias spellings (returns 2 for all aliases instead of [2,3]); candidate correctly accumulates and mirrors [2,3]. Classify this as an original baseline defect against combined aliases/repetition requirements, not a candidate failure or a reason to impose source similarity. The original passes 11/11 fixed probes and X02/X03.

## Qualitative scope review

Reviewed typing propagation, default fill, grouped short flags, negation, terminator and unknown early return. Options reuse/mutation and empty assignment syntax are expressly excluded; different behavior there is not gated.

Tests provide finite behavioral evidence rather than proof for every possible input. No performance, source structure or distribution similarity is required. Implementation review occurred after goals-first plan and probe execution; builder reports were not used.

## Reproduction

See commands.log; stable-probes.mjs is the pre-extension fixed suite snapshot. independent-probes.mjs plus extra-cases.json are separate next-cycle regression candidates with stable X IDs. Original-extra-runner.mjs loads the archived source and, for rosetta, the evaluator's archived dependency snapshots. All machine results are plain arrays mapped to goalId and entryId.
