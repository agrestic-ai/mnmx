# Builder report

Implemented the documented tinydate slice as a dependency-free Node.js ESM package. `index.js` exports the default `tinydate(pattern, customDictionary?)` builder, returning a renderer that formats local calendar and clock fields. It supports the eight required built-in tokens, repeated braced tokens, literal and unbraced text, per-renderer custom additions and overrides, and throws `TypeError` when a braced token has no callable formatter.

## Assumptions and ambiguities

- Token names are recognized only in braces; all other template text is copied as-is.
- A braced name absent from the merged built-in/custom dictionary is treated as unknown and throws when the renderer runs. This also applies to an empty braced name.
- Custom dictionary entries are expected to be synchronous functions. Their return values are converted to strings; invalid custom entries fail as unknown tokens.
- The stated scope excludes invalid dates, non-Date arguments, and years outside 1000–9999, so their behavior is not specified here.

## Validation

Ran `npm test` with Node's built-in test runner: 7 tests passed. Tests cover all built-in tokens, local-time output, literals and empty patterns, repeats, renderer reuse, unknown token failure, custom token arguments, overrides and formatter isolation, and omitted-date behavior.

## Limitations

No upstream implementation or evaluator suite was provided or consulted. Validation is limited to the meaningful behavioral tests included in this package and the contracts in the supplied README and goals.
