# tinydate reconstruction requirements

Implement the scoped JavaScript library with Node.js 22+ ESM. Supply package.json with type=module and a root index.js exposing this public API:

default export tinydate(pattern, customDictionary?) -> render(date = new Date()) -> string.

The builder receives this README and goals.json only. No source, tests or prior implementation is input. Any implementation is acceptable if it satisfies the public behavior. Use no network services at runtime. No build step should be necessary to import index.js. Dependencies are optional, but declare any needed packages.

## Scope

Reusable local-time date formatting, eight built-in tokens and per-formatter custom tokens.

Excluded: Internationalization/timezone conversion, parsing dates, escaping braces, invalid Date objects, non-Date inputs, years outside 1000–9999, performance and legacy distribution variants.

All acceptance entries in goals.json are required observable contracts, including examples and edge semantics. The cases are complementary examples of the scoped API, not permission to special-case the examples. Unless an entry says otherwise, object and array results use ordinary JavaScript values, functions are synchronous, text is Unicode, iteration uses JavaScript property order, and invalid inputs outside the explicitly required cases are unspecified. No byte size, benchmark speed, old-engine compatibility or source similarity requirement applies.

## Goal schema

The JSON root is an array of Agrestic goal specifications. Each has a stable project-prefixed id, plain statement and acceptance object mapping stable kebab-case entry IDs to required observable behavior. owner, nextReview, hold and measure are engine metadata: owner is op:kyle; review follows replay-evaluated; hold.max=0; measure.demonstrated=true. A host may hydrate each specification through goal(spec); the reconstructed library need not depend on Agrestic. Implement every acceptance entry; the metadata does not prescribe internal implementation.


## Inherited goal context (version 1)

The charter `tinydate.context.charter` adopts all 2 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `tinydate.context.implementation` tailor that priority group within its own scope. That child substitutes `tinydate.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Format supported date tokens predictably while retaining literal text and the documented customization.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.


## Boundary conformance examples

Inherited Object methods are not built-in tokens: a recognized {toString} token throws TypeError unless explicitly supplied as a custom token.

A literal closing brace without an opening token brace stays literal, for example YYYY} remains YYYY}.
