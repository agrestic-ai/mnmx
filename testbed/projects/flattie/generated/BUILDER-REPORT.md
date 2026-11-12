# Builder report

Implemented the named ESM export `flattie` in `index.js`, with no runtime dependencies. It creates a fresh ordinary object, traverses own enumerable string keys and array indices, preserves scalar and function leaves, and optionally retains nullish values and sparse slots. Data properties are defined explicitly so `__proto__` is preserved without changing the output prototype.

## Assumptions and ambiguities

- An empty accumulated path adds no separator, including through multiple empty-key containers. A leaf with an empty key remains a leaf; a nonempty prefix followed by an empty key includes the separator.
- Array indices are traversed from zero to length minus one, and additional own enumerable string properties are also traversed. Non-enumerable, inherited and symbol properties are outside the stated scope.
- The separator defaults to a dot when omitted or falsy; the specified empty string therefore selects a dot. Other non-string separator inputs are not specified.
- Null root with preservation enabled, cyclic inputs, collisions, separator escaping and exotic objects are excluded by the bundle; no behavior is promised for them.

## Validation

Ran `npm test` using Node's built-in test runner: all five behavioral tests passed. The tests cover nested and root arrays, separator selection, falsy and function leaves, nullish values and holes, empty paths and containers, invalid roots, `__proto__` data properties, fresh results and input immutability.

## Limitations

Traversal is recursive and is intended for acyclic ordinary objects and arrays. Very deep inputs may exceed the JavaScript call stack. The project makes no claim to compatibility beyond the provided scope.
