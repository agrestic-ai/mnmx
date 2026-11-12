# Feature inventory

Included: Parse ordinary string argv, long flags, short groups, repeated flags, coercion, aliases, defaults, terminator and strict unknown callback.

Excluded: Nested/dotted option structures, minimist/yargs extensions, handling malicious property names, mutation or reuse of options, unusual empty assignment syntax and performance targets.

- parse: empty, long-values, short-groups, negation, repetition, terminator
- options: string-values, boolean-values, aliases, defaults, unknown-stop

Each included acceptance entry maps to a stable semantic case in acceptance-cases.json. Baseline results are executed observations; no claim about a reconstruction or exhaustive upstream compatibility is made.
