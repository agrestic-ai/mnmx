# Repair report

The failure class was a parser boundary: bracket access accepted a bare string or signed number token, but did not use the expression parser, so grouped indices failed before evaluation. The change parses a bracket operand as an expression and evaluates it against the same input as the accessed value, retaining integer validation for numeric indices and own-property lookup for strings.

Scope audited: jq-cli/access covers positive and negative integer indices, out-of-range null, quoted properties, chained access, and dot adjacency; jq-cli/streams covers grouping and composition; jq-cli/exit-errors covers invalid syntax and diagnostics. Related boundaries checked include nested grouping, whitespace around unary minus, negative out-of-range index, grouped string key, access after a property, an arithmetic index, invalid fractional index, and independent multiple inputs. The fractional-index failure produced a diagnostic; a separate process handled subsequent valid inputs. No claim is made about recovery within a process after a runtime error.

Executed evidence: a Node script read `repair-checks/manifest.json` and invoked each `checks[].command` using `spawnSync`; all seven commands exited 0 and reported `pass` (0000 through 0006). A separate `node --input-type=module` assertion script invoked `node artifact/index.mjs -c FILTER` for `.[((0))]`, `.[ ( - 2 ) ]`, `.[(-3)]`, `.[("x")].v`, `.a[(-1)]`, `.[(1 + 0)]`, `.[(1.5)]`, and multiple input values with `.[(-1)]`; all eight assertions passed. These checks do not establish behavior outside the stated scope or replace independent acceptance checks.

Unresolved limitations: none identified within the repaired scope; broader behavior remains subject to independent evaluation.
