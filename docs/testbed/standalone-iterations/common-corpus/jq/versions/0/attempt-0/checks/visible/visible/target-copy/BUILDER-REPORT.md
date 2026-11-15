Implemented a self-contained Node.js filter parser, stream evaluator, JSON input reader, and CLI flags. The implementation covers the specified expression and builtin subset; excluded jq features are not implemented.

Tests: exercised stream arithmetic, property access, mapping, fallback, argument binding, input modes, Unicode sorting, and error exit behavior with Node.js.
