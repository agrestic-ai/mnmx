# Builder report

Implemented the specified dependency-free ESM default export. String paths are split on dots; array paths retain their literal segments. Lookup uses ordinary JavaScript property access and preserves returned references. Empty arrays return the root before fallback is considered.

## Assumptions and ambiguities

- An empty string is a one-segment path naming the empty-string property, consistent with splitting dotted paths.
- Non-array paths outside the stated string scope are not supported; in particular, undefined throws TypeError as required. Array segment types outside string and number are unspecified.
- Property access follows normal JavaScript semantics, including inherited properties and any effects or exceptions caused by getters or proxies. Escaped dots and bracket syntax are outside scope.

## Validation and limitations

`npm test` passed all four behavioral tests under Node v26.13.0. Tests cover nested and literal segments, numerical array indices, fallback and falsy values, nullish traversal, empty paths, identity, immutability, and undefined path errors. Node 22 itself was not available for a separate run; the implementation uses standard language features supported by Node 22.
