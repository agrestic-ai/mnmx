# qss reconstruction requirements

Implement the scoped JavaScript library with Node.js 22+ ESM. Supply package.json with type=module and a root index.js exposing this public API:

named exports encode(params, prefix = "") -> string and decode(query) -> object.

The builder receives this README and goals.json only. No source, tests or prior implementation is input. Any implementation is acceptable if it satisfies the public behavior. Use no network services at runtime. No build step should be necessary to import index.js. Dependencies are optional, but declare any needed packages.

## Scope

Serialize flat query values and arrays, optional literal prefix; parse simple unescaped keys and URI encoded values with scalar coercion and repeated keys.

Excluded: Percent-encoded key decoding (documentation conflicts with source), prototype-like keys, nested structures, raw = in values, empty & segments, leading ?, URLSearchParams plus-as-space rules and browser/UMD distribution.

All acceptance entries in goals.json are required observable contracts, including examples and edge semantics. The cases are complementary examples of the scoped API, not permission to special-case the examples. Unless an entry says otherwise, object and array results use ordinary JavaScript values, functions are synchronous, text is Unicode, iteration uses JavaScript property order, and invalid inputs outside the explicitly required cases are unspecified. No byte size, benchmark speed, old-engine compatibility or source similarity requirement applies.

## Goal schema

The JSON root is an array of Agrestic goal specifications. Each has a stable project-prefixed id, plain statement and acceptance object mapping stable kebab-case entry IDs to required observable behavior. owner, nextReview, hold and measure are engine metadata: owner is op:kyle; review follows replay-evaluated; hold.max=0; measure.demonstrated=true. A host may hydrate each specification through goal(spec); the reconstructed library need not depend on Agrestic. Implement every acceptance entry; the metadata does not prescribe internal implementation.
