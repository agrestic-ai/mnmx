Implemented a self-contained Node.js parser, stream evaluator, and CLI for the specified jq subset. Supports input modes, variables, construction, access, operators, collection functions, and exit status handling. Excluded language features and unspecified error cases are not implemented.

Validation: exercised access, streams, constructors, sorting, variable binding, slurp, short-circuit behavior, input errors, and exit statuses using Node.js CLI smoke tests.
