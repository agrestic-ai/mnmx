# Builder report

Implemented the scoped ESM argument parser with no runtime dependencies or build step. Alias declarations form equivalence classes, and declarations and default types apply across each class. The unknown callback receives the original option token and its return value is returned immediately.

Assumptions and ambiguities: The specification does not precisely define unknown callback spelling for grouped or assigned options; this implementation passes the original token. It treats a non-literal value consumed by a boolean option as positional, including an assigned value. Negative-looking tokens are treated as options, and repeated options accumulate regardless of their declared type. Conflicting string and boolean declarations and other invalid or excluded inputs are unspecified.

Validation: `npm test` passed four behavioral tests covering empty input, long and short options, coercion, repetition, negation, terminator, types, aliases, defaults, and callback early termination. Tests ran using the installed Node runtime.

Limitations: This implements the specified compatibility slice, not a claim of complete upstream mri compatibility. Nested option structures, unusual empty assignment syntax, malicious property names, and other excluded inputs are not supported as contracts.
