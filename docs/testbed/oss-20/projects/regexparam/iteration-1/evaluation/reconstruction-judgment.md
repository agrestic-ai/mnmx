# Independent reconstruction judgment

REJECT: 10/11 stable probes pass; all 3 extras pass. C10 is a clear ignored requirement, not a valid alternate design or ambiguity. inject('/a/:id/:opt?', {}) returns '/a/:id/' rather than '/a/:id'. The optional segment and its separator must disappear under regexparam-inject/inject-missing. The archived original passes C10. Frozen inject explicitly preserves a final empty segment, explaining this reproducible failure. No goal weakening or refinement is warranted. Stable C10 already provides the regression case.

## Qualitative scope review

Reviewed named/optional/suffix/wildcard parsing, regex identity, loose segment boundary and missing-value injection. Static metacharacter escaping, falsey numeric injection and repeated empty segments are excluded.

Tests provide finite behavioral evidence rather than proof for every possible input. No performance, source structure or distribution similarity is required. Implementation review occurred after goals-first plan and probe execution; builder reports were not used.

## Reproduction

See commands.log; stable-probes.mjs is the pre-extension fixed suite snapshot. independent-probes.mjs plus extra-cases.json are separate next-cycle regression candidates with stable X IDs. Original-extra-runner.mjs loads the archived source and, for rosetta, the evaluator's archived dependency snapshots. All machine results are plain arrays mapped to goalId and entryId.
