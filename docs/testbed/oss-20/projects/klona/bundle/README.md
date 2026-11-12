# klona scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `named klona(value)`. Only the stated API is required; no original package installation is needed.

Deep clone acyclic ordinary objects and arrays, Date, RegExp (including lastIndex), Map keys and values, Set elements, ArrayBuffer and typed arrays. Nested mutable values become independent copies, retaining values and container types; primitives including null/undefined and functions pass through unchanged. Clone an own enumerable __proto__ key as a safe data property.

Excluded from this replay scope: json/lite/full variants, cycles/shared-reference graph preservation, custom classes, property descriptors/symbol/non-enumerable properties, DataView offsets, exotic built-ins, packaging/types/performance. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

Next-cycle clarification (klona-sparse-array-policy): Sparse array holes may remain holes or become own undefined elements; preserve array length and indexed values. Hole ownership is not required.
