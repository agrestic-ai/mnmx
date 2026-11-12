# Builder report

Implemented the scoped ESM API without runtime dependencies.

Assumptions and ambiguities: Fallback takes precedence over timeout message; clear disables only the timer.

Validation: `node --test` passed in this output directory. Tests exercise public behavior including state changes and failure paths.

Known limitations: Excluded behavior in the requirements is not implemented or guaranteed.
