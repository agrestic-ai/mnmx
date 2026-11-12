# Builder report

Implemented the documented dependency-free ESM `dlv(object, path, defaultValue?)` API in `index.js`, with Node's built-in test runner and no runtime dependencies.

## Assumptions and ambiguity

- The goal statement and the README both explicitly settle that an undefined path throws `TypeError`, despite describing that choice as conflicting with another README version.
- Dotted strings are split on literal dots. Array segments are used literally, so a segment containing a dot addresses a key containing a dot. Numeric array segments use normal JavaScript property lookup.
- The requirements do not define behavior for other path types or invalid array segments. This implementation throws `TypeError` for those inputs, keeping accepted path shapes explicit.
- Empty string paths follow ordinary split semantics and therefore address the empty-string property. Only the required empty array path is specially guaranteed to return the root.

## Validation

Ran `npm test` (Node's `node --test`) covering dotted and literal segment lookup, numeric segments, defaults, explicit undefined, falsy and null values, nullish roots/intermediates, reference identity, empty paths, undefined-path failure, and non-mutation.

## Limitations

This intentionally implements only the scoped API. Escaped dot/bracket syntax, setters, special inherited-property policies, browser/CommonJS builds, and type declarations are outside scope. The package declares Node.js 22 or newer as requested.
