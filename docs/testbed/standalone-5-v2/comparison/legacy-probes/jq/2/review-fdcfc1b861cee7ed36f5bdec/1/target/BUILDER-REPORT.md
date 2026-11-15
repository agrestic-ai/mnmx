Implemented a self-contained Node.js filter interpreter and CLI for the specified subset. The parser builds expressions with precedence and the evaluator propagates result streams through pipes, constructors, built-ins, and fallback.

Validation: exercised access, streams, constructors, variables, sorting/grouping, input modes, and error/exit behavior with Node CLI smoke tests. The excluded language features and flags are not implemented; behavior outside the specified input domain is unspecified.

Repair validation: 14 CLI checks passed, covering constructor pipes and field separators, short-circuit boolean operations, Unicode comparison and sorting, keyword property access, negative filters, streams, variables, slurp, null input, exit status, and division errors. The implementation remains limited to the specified subset.

Second repair: binary arithmetic and comparison streams evaluate right-hand results as the outer product, and unparenthesized comparison chains are rejected. Verified 14 CLI cases covering both fixes, parenthesized comparisons, streams, map, fallback, constructors, boolean short-circuiting, missing prototype keys, slurp, exit statuses, division by zero, and malformed JSON.
