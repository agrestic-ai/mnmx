# dlv scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `default dlv(object, path, defaultValue?)`. Only the stated API is required; no original package installation is needed.

Read dotted string paths or arrays of string/number segments without mutation. Missing or undefined terminal values return the optional default (undefined if omitted); terminal null, false, zero and empty string remain values. Nullish intermediate/root values safely yield the default. Empty array path returns root. Undefined path throws TypeError (chosen compatibility contract despite README conflict).

Excluded from this replay scope: escaped dots/bracket syntax, setters, inherited-property policy beyond normal JS lookup, browser/CommonJS builds, types, size targets. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.


## Inherited goal context (version 1)

The charter `dlv.context.charter` adopts all 1 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `dlv.context.implementation` tailor that priority group within its own scope. That child substitutes `dlv.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Make path lookup and fallback behavior predictable without mutating the input.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.


## Boundary conformance examples

An empty array path returns the root exactly, including null and undefined, even when a fallback argument is supplied; dlv(undefined, [], "fallback") is undefined.

These examples clarify the existing empty-path, container-selection or data-preservation contracts. They do not prescribe implementation internals.
