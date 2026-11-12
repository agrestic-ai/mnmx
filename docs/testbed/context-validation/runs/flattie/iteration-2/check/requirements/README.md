# flattie scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `named flattie(input, glue?, keepNullish?)`. Only the stated API is required; no original package installation is needed.

Return a new flat object for acyclic objects and arrays without mutation. Join nested string keys and array indices with glue (default dot; empty string also selects dot). Preserve non-object leaves including 0,false,empty string,NaN and function identity. Omit null/undefined and array holes by default; keepNullish true includes these, with holes represented by undefined. Empty containers contribute no keys. Non-object roots return an empty object; null root with default options returns empty object.

Excluded from this replay scope: cycles, key collisions, escaping separators, symbol/inherited properties, exotic object/prototype behavior, null root with keepNullish true, packaging/types/performance. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

Next-cycle clarification (flattie-empty-key-prefix): For compatibility, an empty accumulated prefix contributes no separator: flattie({"":{a:1}}) returns {a:1}. Empty string leaf keys remain empty keys.


## Inherited goal context (version 1)

The charter `flattie.context.charter` adopts all 1 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `flattie.context.implementation` tailor that priority group within its own scope. That child substitutes `flattie.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Flatten supported nested inputs with precise key composition and empty-value behavior.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.


## Boundary conformance examples

Ordinary own data keys are preserved even when named __proto__: flattening an own __proto__ scalar leaf produces an own output property with that same value.

With nullish preservation enabled, an own __proto__ null leaf remains an own output property; storing it must not substitute for a data property by changing the result prototype.

These examples clarify the existing empty-path, container-selection or data-preservation contracts. They do not prescribe implementation internals.
