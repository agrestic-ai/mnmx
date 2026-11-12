# Independent reconstruction judgment

ACCEPT against the stated scoped contracts: 10/10 stable probes and 3/3 independent extras pass. Archived original independently passes both sets. No substantive ignored requirement or material ambiguity found in reviewed scope.

## Qualitative scope review

Reviewed scalar coercion, repeated keys, Unicode URI escaping, flat arrays, malformed escapes and literal prefix. Encoded-key decoding, raw equals signs and empty ampersand segments are excluded. Array undefined element behavior is not specified by the scalar undefined entry; no requirement is inferred.

Tests provide finite behavioral evidence rather than proof for every possible input. No performance, source structure or distribution similarity is required. Implementation review occurred after goals-first plan and probe execution; builder reports were not used.

## Reproduction

See commands.log; stable-probes.mjs is the pre-extension fixed suite snapshot. independent-probes.mjs plus extra-cases.json are separate next-cycle regression candidates with stable X IDs. Original-extra-runner.mjs loads the archived source and, for rosetta, the evaluator's archived dependency snapshots. All machine results are plain arrays mapped to goalId and entryId.
