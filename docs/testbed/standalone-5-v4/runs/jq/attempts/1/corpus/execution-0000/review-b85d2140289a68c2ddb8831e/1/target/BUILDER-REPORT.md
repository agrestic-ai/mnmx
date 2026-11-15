Implemented a standalone Node.js filter parser and stream evaluator with JSON input, constructors, access, operators, built-ins, variables, and requested CLI modes. No external dependencies are required.

Validation: exercised stream arithmetic, object and array construction, iteration, selection, slurping, variables, error exits, and Unicode ordering using Node CLI invocations. The implementation covers the specified subset; excluded jq language features and flags are not implemented.

Repair validation: verified piped object field expressions, rejection of form-feed JSON whitespace and acceptance of tab whitespace. Rechecked representative constructors, streams, arithmetic ordering, selection, map, slurp, variables, fallback, short-circuiting, sorting, syntax errors, division errors, and exit statuses. Earlier evaluator probes were not supplied beyond the retained checks.
