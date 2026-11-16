# Repair report

The failure class was a separate, overly restrictive bracket-index parser: it accepted a literal with at most one surrounding pair of parentheses, so normal expression grouping and unary negation could not compose (jq-cli/access, jq-cli/streams, jq-cli/arithmetic). Bracket contents now use the ordinary expression parser and evaluate the resulting index; integer array indices and string object keys retain their existing access behavior.

Audited related behavior: grouped positive and negative indices, repeated unary negation, out-of-range indices, grouped quoted keys, indexing after property access, and arithmetic within an index (jq-cli/access, jq-cli/arithmetic, jq-cli/streams). Invalid unmatched grouping produces a diagnostic and a nonzero exit (jq-cli/exit-errors). Each CLI invocation is independent; no persistent state is shared between failures and subsequent invocations. This is an implementation observation, not a separate persistence test.

Executed checks:

- Executed every command in `repair-checks/manifest.json` using a Node script iterating `checks` and `spawnSync` with each command array. All nine commands exited 0 and reported `pass`, including the previously failing grouped-negative-index check and all earlier passing checks.
- Ran a Node `spawnSync`/assert sibling-case script against `artifact/index.mjs -c`: `.[-((1))]`, `.[(-(-1))]`, `.[((0))]`, `.[(-(3))]`, `.[(("x"))]`, `.a[(-(1))]`, and `.[ (1 + 0) ]` returned the expected values. Malformed `.[((1)]` and `.[-(1]` both exited nonzero with diagnostics. The script exited 0.

No unresolved limitation specific to this repair is known. These checks do not establish complete conformance beyond the exercised cases.
