# dset scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `named dset(object, path, value) returning undefined`. Only the stated API is required; no original package installation is needed.

Mutate a supplied object along a dotted string or array path. Create objects for ordinary following keys and arrays for nonnegative integer following keys. Reuse existing object/array containers, replace primitive intermediates, overwrite final values without merging, preserve unrelated values. Values retain reference identity. Empty array path is a no-op. Abort traversal when a segment is __proto__, constructor or prototype; never pollute Object.prototype. Prefix containers created before an unsafe segment need not roll back.

Excluded from this replay scope: merge mode, invalid root/path types, negative/fractional/leading-zero index classification, escaped path syntax, prototype-bearing custom objects, distribution formats/types/size. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.
