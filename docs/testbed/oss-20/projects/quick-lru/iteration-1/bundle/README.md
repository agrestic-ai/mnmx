# quick-lru: scoped reconstruction requirements

Implement a Node.js ESM package for Node >=22, with package.json declaring type module and root index.js. No build step may be necessary to import index.js. Public surface: Default QuickLRU class (Map subclass), new QuickLRU({maxSize,maxAge?:number,onEviction?}). set(key,value,{maxAge?}?) returns instance; get, has, peek, delete, clear; size/maxSize/maxAge getters; keys/values/entriesAscending/entriesDescending/entries, iterator, forEach; resize(newSize), evict(count=1), expiresIn(key).

Read every goals.json entry as an independently required observable contract. It is an array of Agrestic goal specs: id is stable identity, statement is intent, acceptance maps stable kebab-case entry IDs to observable requirements; owner is metadata, nextReview schedules review, hold.max=0 and measure.demonstrated=true request demonstrated acceptance. Consumers hydrate each object with the engine goal() factory; the package itself must not import Agrestic. Runtime dependencies are allowed when declared; no original source is supplied. Every listed goal and entry is required; excluded behavior is outside this reconstruction scope. APIs or options not listed are not required.

Excluded: Exact dual-generation eviction timing and iteration order after promotions, guarantees of strict per-access LRU, non-numeric maxAge/coercion edges, toString/inspect decoration, TypeScript declarations. Capacity is a target: temporary retention up to twice maxSize is permitted; size is capped at maxSize.

Use behaviorally meaningful tests. Requirements specify public behavior and leave internal representation and algorithms free. Timing tests should use generous margins; deadlines describe scheduling intent, not hard realtime guarantees.
