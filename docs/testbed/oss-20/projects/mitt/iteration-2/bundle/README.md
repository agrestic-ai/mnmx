# mitt scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `default mitt(optionalMap?) => {all,on,off,emit}`. Only the stated API is required; no original package installation is needed.

Create independent synchronous event emitters. all is the supplied Map or a new Map; keys may be strings/symbols. on appends handlers, allowing duplicates; emit invokes matching handlers in registration order with payload identity then wildcard handlers with (type,payload). Methods work detached from their object. off(type,handler) removes one matching registration and ignores absent handlers; off(type) removes all for that type. all.clear removes every registration. Matching handler iteration is a snapshot: handlers removed during a dispatch still run for that dispatch, additions wait until next. Handler exceptions propagate and stop subsequent delivery.

Excluded from this replay scope: TypeScript types, browser/UMD/CommonJS builds, size/performance targets, manually emitting wildcard event, asynchronous delivery, invalid handlers, wildcard registration mutation timing. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

Next-cycle clarification (mitt-map-empty-list-policy): After off(type), the supplied/public Map may either omit that type or retain an empty handler array; no empty-entry representation is required.
