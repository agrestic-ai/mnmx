# Builder report

Implemented the named ESM export `klona` for the stated acyclic compatibility slice. Arrays retain their length and holes, and ordinary objects retain their prototype; enumerable string keys are copied as writable data properties. Map entries, Set elements, RegExp `lastIndex`, and nested values are recursively cloned. Typed arrays are reconstructed from their visible elements with independent storage.

## Assumptions and ambiguities

- The sparse-array clarification permits retaining holes, which this implementation does.
- Shared-reference preservation, cyclic inputs, custom classes, descriptors, symbols, non-enumerable properties, DataView behavior, and exotic built-ins are outside the specified scope. Repeated references may become distinct clones.
- Extra enumerable properties attached to built-in containers are not specified and are not copied. Typed-array byte offsets and shared backing relationships are not retained; the visible typed values and independence are retained.
- Cross-realm built-ins are not explicitly specified and are not handled specially.

## Validation

Ran `npm test` using Node's test runner: all six behavioral tests passed. Tests cover nested independence, sparse length, primitive and function identity, Date and RegExp state including mutable `lastIndex`, Map and Set contents, buffer and typed-array independence, and safe own `__proto__` copying.
