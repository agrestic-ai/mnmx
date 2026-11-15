Implemented a self-contained Node.js filter interpreter and CLI for the specified subset. The parser builds expressions with precedence and the evaluator propagates result streams through pipes, constructors, built-ins, and fallback.

Validation: exercised access, streams, constructors, variables, sorting/grouping, input modes, and error/exit behavior with Node CLI smoke tests. The excluded language features and flags are not implemented; behavior outside the specified input domain is unspecified.
