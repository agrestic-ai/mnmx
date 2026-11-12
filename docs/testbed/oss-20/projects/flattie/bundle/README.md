# flattie scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `named flattie(input, glue?, keepNullish?)`. Only the stated API is required; no original package installation is needed.

Return a new flat object for acyclic objects and arrays without mutation. Join nested string keys and array indices with glue (default dot; empty string also selects dot). Preserve non-object leaves including 0,false,empty string,NaN and function identity. Omit null/undefined and array holes by default; keepNullish true includes these, with holes represented by undefined. Empty containers contribute no keys. Non-object roots return an empty object; null root with default options returns empty object.

Excluded from this replay scope: cycles, key collisions, escaping separators, symbol/inherited properties, exotic object/prototype behavior, null root with keepNullish true, packaging/types/performance. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

Next-cycle clarification (flattie-empty-key-prefix): For compatibility, an empty accumulated prefix contributes no separator: flattie({"":{a:1}}) returns {a:1}. Empty string leaf keys remain empty keys.
