Implemented the scoped manifest parser, dependency scheduler, incremental command and depfile state, parallel execution, and dry runs using Node standard libraries. State is stored in the build working directory.

Limitations: Ninja features outside the specified scope are unsupported. Depfiles use the specified simple Make-style syntax.

Validation: `node --check index.mjs` passed. A two-edge copy fixture built in dependency order, produced the expected content, and performed no commands on a second invocation.
