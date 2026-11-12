Review plan

Read complete fixed README and goals.json, including scope exclusions, before candidate source. Independently copy frozen candidate to a fresh temporary directory and rerun every registered suite from measurement evidenceIdentity.suiteCommands. Inspect public implementation and run at least two additional scoped edge checks. Judge only reproduced scoped violations, citing exact goal and entry; preserve logs, scripts, and JSON.

Fixed bundle:
# dequal scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `named dequal(a,b) returning boolean`. Only the stated API is required; no original package installation is needed.

Compare acyclic supported values recursively without mutation. Scalars use strict equality plus NaN equals NaN (0 equals -0); functions compare identity. Plain objects compare own enumerable string keys independent of insertion order, distinguishing absent and undefined keys. Arrays compare length and order. Dates compare timestamp; regexps compare source/flags. Sets and Maps compare contents without insertion-order sensitivity using deep value equality including object keys. Compare same-type ArrayBuffers, Uint8Array and full-buffer DataViews by byte content. Different supported container types are unequal.

Excluded from this replay scope: lite mode, cycles, symbols/non-enumerables, custom class/prototype inheritance contracts, duplicate structurally equal Map keys/Set members, multi-byte typed arrays and DataView subview quirks, packaging/types/performance. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

[
  {
    "id": "dequal-core",
    "statement": "Compare acyclic supported values recursively without mutation. Scalars use strict equality plus NaN equals NaN (0 equals -0); functions compare identity. Plain objects compare own enumerable string keys independent of insertion order, distinguishing absent and undefined keys. Arrays compare length and order. Dates compare timestamp; regexps compare source/flags. Sets and Maps compare contents without insertion-order sensitivity using deep value equality including object keys. Compare same-type ArrayBuffers, Uint8Array and full-buffer DataViews by byte content. Different supported container types are unequal.",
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
      "scalars": "Strict scalars plus NaN and signed zero: true/false.",
      "objects": "Key order irrelevant: true.",
      "missing": "Missing differs from undefined: false.",
      "arrays": "Array order and length matter: false.",
      "dates": "Timestamp equality: true/false.",
      "regexp": "Compare source and flags: true/false.",
      "sets": "Deep unordered set values: true/false.",
      "maps": "Deep unordered map keys and values: true/false.",
      "binary": "Binary content differs: true/false.",
      "identity-types": "Function identity and type boundaries: true/false."
    }
  }
]
