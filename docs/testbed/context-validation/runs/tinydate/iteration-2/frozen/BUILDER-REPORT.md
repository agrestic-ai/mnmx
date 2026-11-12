# Builder report

Implemented the requested ESM default export as a reusable local-time formatter with eight built-in tokens and per-formatter custom functions. No runtime dependencies or build step are needed.

## Assumptions and ambiguities

The specification does not precisely define the grammar of a recognized braced token. This implementation recognizes a nonempty sequence without braces between `{` and `}`; empty braces and unmatched braces remain literal. Nested braces are outside the specified examples. Custom dictionaries are copied when the formatter is created; subsequent mutation of the source dictionary is unspecified. Custom return values are converted to strings by JavaScript replacement semantics.

## Validation

`npm test` passed all five behavioral tests on Node v26.13.0. Tests exercise all eight local fields, padding, repeated tokens, reuse with different dates, literals, unknown and inherited token failures, custom token arguments and overrides, isolation, and default current time.

## Limitations

The stated exclusions apply: invalid dates, non-Date inputs, years outside 1000–9999, parsing, escaping, timezone conversion, and internationalization are not supported contracts. Node 22 compatibility was targeted using standard ESM and JavaScript features, but the installed runtime was Node 26.
