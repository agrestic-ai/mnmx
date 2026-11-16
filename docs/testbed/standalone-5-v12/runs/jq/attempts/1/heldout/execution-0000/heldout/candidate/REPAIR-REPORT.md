# Repair report

- `jq-cli / exit-errors`, `input-output`, and `input-modes`: Input splitting used JavaScript `\s`, which accepts characters outside JSON whitespace. Restricted separators to space, tab, CR and LF, leaving JSON.parse to reject other characters. Audited separators at the beginning and between values, multiple values and slurp; malformed input produces a diagnostic and a nonzero status. Inputs are parsed before evaluation, so a malformed later value produces no output in the tested cases.
- `jq-cli / access`, `streams`, and `arithmetic`: Bracket parsing accepted only bare literal keys and a bare minus-number pair, ignoring grouping and unary negation. Added recursive parsing for grouped literal keys and unary numeric negation. Audited negative and out-of-range indices, grouping, whitespace, quoted keys, malformed syntax, and a fresh invocation after failure. Existing chained property access remains covered by the retained checks.

## Executed checks

- Executed every command array in `repair-checks/manifest.json` using Node's `spawnSync`; all ten commands exited 0 and reported `pass` (0000 through 0009).
- Ran a Node `spawnSync` sibling-case script against `artifact/index.mjs`: legal JSON whitespace and multiple values, form feed between values, vertical tab, malformed slurp input, nested grouped negative index, out-of-range index, grouped string key, invalid bracket syntax, and a subsequent valid invocation all passed their expected status/output/diagnostic assertions.

## Limitations

The tests above are executed evidence, not a claim of exhaustive coverage. Bracket keys remain limited to the scoped quoted keys and integer literals with grouping and unary negation; arbitrary computed indices are outside the stated subset. Existing builder limitations otherwise remain as documented in BUILDER-REPORT.md.
