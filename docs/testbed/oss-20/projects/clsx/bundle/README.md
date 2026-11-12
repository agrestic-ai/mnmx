# clsx scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `default and named clsx(...inputs)`. Only the stated API is required; no original package installation is needed.

Construct class strings recursively from strings, nonzero numbers, nested arrays and enumerable string object keys with truthy values. Preserve traversal order and duplicates; separate retained terms by one added space; preserve whitespace inside strings. Discard falsy values and standalone booleans/functions. Do not mutate inputs.

Excluded from this replay scope: lite mode, browser/UMD/CommonJS builds, TypeScript declarations, performance/size promises, cyclic inputs, symbols and exotic objects. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.
