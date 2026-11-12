# dequal scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `named dequal(a,b) returning boolean`. Only the stated API is required; no original package installation is needed.

Compare acyclic supported values recursively without mutation. Scalars use strict equality plus NaN equals NaN (0 equals -0); functions compare identity. Plain objects compare own enumerable string keys independent of insertion order, distinguishing absent and undefined keys. Arrays compare length and order. Dates compare timestamp; regexps compare source/flags. Sets and Maps compare contents without insertion-order sensitivity using deep value equality including object keys. Compare same-type ArrayBuffers, Uint8Array and full-buffer DataViews by byte content. Different supported container types are unequal.

Excluded from this replay scope: lite mode, cycles, symbols/non-enumerables, custom class/prototype inheritance contracts, duplicate structurally equal Map keys/Set members, multi-byte typed arrays and DataView subview quirks, packaging/types/performance. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.


## Inherited goal context (version 1)

The charter `dequal.context.charter` adopts all 1 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `dequal.context.implementation` tailor that priority group within its own scope. That child substitutes `dequal.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Preserve the documented equality semantics across supported value types, identity and nested structures.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.
