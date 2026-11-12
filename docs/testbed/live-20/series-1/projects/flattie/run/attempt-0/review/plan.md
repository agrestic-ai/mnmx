Review plan

Read complete fixed README and goals.json, including scope exclusions, before candidate source. Independently copy frozen candidate to a fresh temporary directory and rerun every registered suite from measurement evidenceIdentity.suiteCommands. Inspect public implementation and run at least two additional scoped edge checks. Judge only reproduced scoped violations, citing exact goal and entry; preserve logs, scripts, and JSON.

Fixed bundle:
# flattie scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `named flattie(input, glue?, keepNullish?)`. Only the stated API is required; no original package installation is needed.

Return a new flat object for acyclic objects and arrays without mutation. Join nested string keys and array indices with glue (default dot; empty string also selects dot). Preserve non-object leaves including 0,false,empty string,NaN and function identity. Omit null/undefined and array holes by default; keepNullish true includes these, with holes represented by undefined. Empty containers contribute no keys. Non-object roots return an empty object; null root with default options returns empty object.

Excluded from this replay scope: cycles, key collisions, escaping separators, symbol/inherited properties, exotic object/prototype behavior, null root with keepNullish true, packaging/types/performance. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

Next-cycle clarification (flattie-empty-key-prefix): For compatibility, an empty accumulated prefix contributes no separator: flattie({"":{a:1}}) returns {a:1}. Empty string leaf keys remain empty keys.

[
  {
    "id": "flattie-core",
    "statement": "Return a new flat object for acyclic objects and arrays without mutation. Join nested string keys and array indices with glue (default dot; empty string also selects dot). Preserve non-object leaves including 0,false,empty string,NaN and function identity. Omit null/undefined and array holes by default; keepNullish true includes these, with holes represented by undefined. Empty containers contribute no keys. Non-object roots return an empty object; null root with default options returns empty object.",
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
      "nested": "Flatten nested keys: dotted leaves.",
      "arrays": "Flatten root and nested arrays: numeric paths.",
      "glue": "Use custom separator: custom key.",
      "nullish": "Drop nullish values by default: only defined leaves.",
      "keep-nullish": "Preserve nullish when requested: own keys.",
      "holes": "Preserve array holes as undefined when requested: indexed own key.",
      "leaves": "Preserve falsy scalar leaves: same values.",
      "empty": "Empty containers contribute no keys: empty object.",
      "invalid-root": "Nonobject and null roots return objects: empty objects.",
      "mutation": "No mutation or reused result: unchanged input."
    }
  }
]
