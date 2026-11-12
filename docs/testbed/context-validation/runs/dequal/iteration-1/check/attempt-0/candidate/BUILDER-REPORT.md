# Builder report

Implemented the stated ESM `dequal` API with no runtime dependencies. Comparison is recursive, uses unordered one-to-one matching for sets and maps, and reads byte sequences for the three specified binary types. It does not modify inputs.

## Assumptions and ambiguities

- Arrays are compared by length and indexed values; a hole and an explicit `undefined` at the same index therefore compare equal. Extra named array properties are outside the stated array contract.
- Dates compare their numeric timestamps with strict equality, so two invalid dates do not compare equal. The scope does not specify invalid-date behavior.
- Plain object prototype differences are ignored; only own enumerable string keys participate. Behavior for custom class instances is outside the stated scope.
- Duplicate structurally equal set members and map keys, cycles, other typed arrays and other excluded cases are not supported contracts. DataView byte offsets are respected, though subview behavior is excluded from the required scope.

## Validation

`npm test` passed all five behavior-focused tests under Node v26.13.0. Tests cover scalar and identity semantics, nested objects and missing keys, array order and length, dates and regular expressions, unordered deeply nested sets and maps, binary content and type boundaries, and preservation of inputs. The implementation uses standard features available in Node 22; Node 22 itself was not available for the recorded run.
