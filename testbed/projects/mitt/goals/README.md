# mitt scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `default mitt(optionalMap?) => {all,on,off,emit}`. Only the stated API is required; no original package installation is needed.

Create independent synchronous event emitters. all is the supplied Map or a new Map; keys may be strings/symbols. on appends handlers, allowing duplicates; emit invokes matching handlers in registration order with payload identity then wildcard handlers with (type,payload). Methods work detached from their object. off(type,handler) removes one matching registration and ignores absent handlers; off(type) removes all for that type. all.clear removes every registration. Matching handler iteration is a snapshot: handlers removed during a dispatch still run for that dispatch, additions wait until next. Handler exceptions propagate and stop subsequent delivery.

Excluded from this replay scope: TypeScript types, browser/UMD/CommonJS builds, size/performance targets, manually emitting wildcard event, asynchronous delivery, invalid handlers, wildcard registration mutation timing. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

Next-cycle clarification (mitt-map-empty-list-policy): After off(type), the supplied/public Map may either omit that type or retain an empty handler array; no empty-entry representation is required.


## Inherited goal context (version 1)

The charter `mitt.context.charter` adopts all 1 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `mitt.context.implementation` tailor that priority group within its own scope. That child substitutes `mitt.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Preserve synchronous event ordering, handler identity and mutation-during-dispatch semantics.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.
