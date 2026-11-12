# klona scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `named klona(value)`. Only the stated API is required; no original package installation is needed.

Deep clone acyclic ordinary objects and arrays, Date, RegExp (including lastIndex), Map keys and values, Set elements, ArrayBuffer and typed arrays. Nested mutable values become independent copies, retaining values and container types; primitives including null/undefined and functions pass through unchanged. Clone an own enumerable __proto__ key as a safe data property.

Excluded from this replay scope: json/lite/full variants, cycles/shared-reference graph preservation, custom classes, property descriptors/symbol/non-enumerable properties, DataView offsets, exotic built-ins, packaging/types/performance. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

Next-cycle clarification (klona-sparse-array-policy): Sparse array holes may remain holes or become own undefined elements; preserve array length and indexed values. Hole ownership is not required.


## Inherited goal context (version 1)

The charter `klona.context.charter` adopts all 1 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `klona.context.implementation` tailor that priority group within its own scope. That child substitutes `klona.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Clone the supported value types while preserving the documented identity and independence guarantees.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.


RegExp lastIndex is included in deep independence even when explicitly assigned an ordinary mutable object. Preserve its value without sharing that mutable object with the input.
