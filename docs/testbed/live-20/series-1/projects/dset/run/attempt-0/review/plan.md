Review plan

Read complete fixed README and goals.json, including scope exclusions, before candidate source. Independently copy frozen candidate to a fresh temporary directory and rerun every registered suite from measurement evidenceIdentity.suiteCommands. Inspect public implementation and run at least two additional scoped edge checks. Judge only reproduced scoped violations, citing exact goal and entry; preserve logs, scripts, and JSON.

Fixed bundle:
# dset scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `named dset(object, path, value) returning undefined`. Only the stated API is required; no original package installation is needed.

Mutate a supplied object along a dotted string or array path. Create objects for ordinary following keys and arrays for nonnegative integer following keys. Reuse existing object/array containers, replace primitive intermediates, overwrite final values without merging, preserve unrelated values. Values retain reference identity. Empty array path is a no-op. Abort traversal when a segment is __proto__, constructor or prototype; never pollute Object.prototype. Prefix containers created before an unsafe segment need not roll back.

Excluded from this replay scope: merge mode, invalid root/path types, negative/fractional/leading-zero index classification, escaped path syntax, prototype-bearing custom objects, distribution formats/types/size. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

[
  {
    "id": "dset-core",
    "statement": "Mutate a supplied object along a dotted string or array path. Create objects for ordinary following keys and arrays for nonnegative integer following keys. Reuse existing object/array containers, replace primitive intermediates, overwrite final values without merging, preserve unrelated values. Values retain reference identity. Empty array path is a no-op. Abort traversal when a segment is __proto__, constructor or prototype; never pollute Object.prototype. Prefix containers created before an unsafe segment need not roll back.",
    "owner": "op:kyle",
    "nextReview": {
      "on": "replay-evaluated"
    },
    "hold": {
      "max": 0
    },
    "measure": {
      "demonstrated": true
    },
    "acceptance": {
      "nested": "Create object chain: nested 3.",
      "arrays": "Create arrays for integer segments: nested arrays.",
      "array-path": "Accept array path and numeric segment: array value.",
      "preserve": "Reuse containers and siblings: same identity.",
      "replace": "Replace primitive intermediate: object chain.",
      "overwrite": "Final object replaces rather than merges: new object.",
      "reference": "Assigned reference retained: same identity.",
      "unsafe": "Reject dangerous segments: no pollution or dangerous own keys.",
      "empty-path": "Empty array does nothing: unchanged.",
      "falsy": "Store null undefined and false: present own properties."
    }
  }
]
