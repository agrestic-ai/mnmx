# Builder report

Implemented the scoped ESM API without runtime dependencies.

Assumptions and ambiguities: AbortError exposes originalError; TypeError is treated as non-network because network detection is outside scope.

Validation: `node --test` passed in this output directory. Tests exercise public behavior including state changes and failure paths.

Known limitations: Excluded behavior in the requirements is not implemented or guaranteed.
