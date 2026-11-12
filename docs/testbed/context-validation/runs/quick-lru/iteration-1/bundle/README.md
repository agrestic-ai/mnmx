# quick-lru: scoped reconstruction requirements

Implement a Node.js ESM package for Node >=22, with package.json declaring type module and root index.js. No build step may be necessary to import index.js. Public surface: Default QuickLRU class (Map subclass), new QuickLRU({maxSize,maxAge?:number,onEviction?}). set(key,value,{maxAge?}?) returns instance; get, has, peek, delete, clear; size/maxSize/maxAge getters; keys/values/entriesAscending/entriesDescending/entries, iterator, forEach; resize(newSize), evict(count=1), expiresIn(key).

Read every goals.json entry as an independently required observable contract. It is an array of Agrestic goal specs: id is stable identity, statement is intent, acceptance maps stable kebab-case entry IDs to observable requirements; owner is metadata, nextReview schedules review, hold.max=0 and measure.demonstrated=true request demonstrated acceptance. Consumers hydrate each object with the engine goal() factory; the package itself must not import Agrestic. Runtime dependencies are allowed when declared; no original source is supplied. Every listed goal and entry is required; excluded behavior is outside this reconstruction scope. APIs or options not listed are not required.

Excluded: Exact dual-generation eviction timing and iteration order after promotions, guarantees of strict per-access LRU, non-numeric maxAge/coercion edges, toString/inspect decoration, TypeScript declarations. Capacity is a target: temporary retention up to twice maxSize is permitted; size is capped at maxSize.

Use behaviorally meaningful tests. Requirements specify public behavior and leave internal representation and algorithms free. Timing tests should use generous margins; deadlines describe scheduling intent, not hard realtime guarantees.


## Inherited goal context (version 1)

The charter `quick-lru.context.charter` adopts all 10 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `quick-lru.context.implementation` tailor that priority group within its own scope. That child substitutes `quick-lru.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Preserve cache identity, iteration and eviction semantics across generation boundaries.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.
