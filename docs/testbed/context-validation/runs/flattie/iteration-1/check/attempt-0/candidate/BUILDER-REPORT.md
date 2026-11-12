# Builder report

## Assumptions and ambiguities

- Traversal uses own enumerable string-keyed properties (`Object.keys`); symbol and inherited properties are outside the stated scope.
- Arrays are traversed by index from zero to `length - 1`, so holes can be emitted as own `undefined` values when `keepNullish` is true.
- An empty accumulated prefix adds no separator. Thus `{ "": { a: 1 } }` produces `{ a: 1 }`; a direct empty-string leaf key remains `""`.
- Non-object roots, including functions, return a fresh empty plain object. The excluded null-root/`keepNullish: true` case follows the same behavior.
- Glue is treated as a string; omitted or empty glue selects `.`.

## Validation

Ran `npm test` on the delivered Node.js implementation. The behavioral suite covers nested objects, root and nested arrays, separators, empty-key prefixes, nullish values, array holes, falsy leaves, functions, empty containers, invalid roots, immutability, and fresh results.

## Limitations

The documented exclusions remain out of scope: cycles, key collisions, separator escaping, symbol/inherited properties, exotic prototypes, null root with `keepNullish: true`, packaging/types, and performance characteristics. The implementation assumes acyclic inputs.
