# Feature inventory

Scope is an intentional practical core, not full package compatibility.

Included public API: Default QuickLRU class (Map subclass), new QuickLRU({maxSize,maxAge?:number,onEviction?}). set(key,value,{maxAge?}?) returns instance; get, has, peek, delete, clear; size/maxSize/maxAge getters; keys/values/entriesAscending/entriesDescending/entries, iterator, forEach; resize(newSize), evict(count=1), expiresIn(key).

Included contracts:
- quick-lru-validate: Nonpositive maxSize throws TypeError.
- quick-lru-values: set/get/has preserve arbitrary key and value identity, including undefined values.
- quick-lru-delete: delete reports removal and clear empties the cache without eviction callback.
- quick-lru-update: Replacing a key exposes only the latest value and one visible entry.
- quick-lru-pressure: Sustained insertion evicts old untouched keys and reported size stays within target.
- quick-lru-expiry: Per-item maxAge overrides default, expired reads remove entries and notify eviction.
- quick-lru-ttl: expiresIn returns undefined for missing, Infinity for immortal and remaining time for expiring entries without deleting.
- quick-lru-iteration: Unpromoted entries enumerate oldest first through entries and reverse through entriesDescending; forEach gets value,key,cache.
- quick-lru-resize: Shrinking removes oldest entries and updates maxSize; invalid resize throws.
- quick-lru-evict: evict removes oldest entries with callbacks but keeps at least one live item.

Excluded: Exact dual-generation eviction timing and iteration order after promotions, guarantees of strict per-access LRU, non-numeric maxAge/coercion edges, toString/inspect decoration, TypeScript declarations. Capacity is a target: temporary retention up to twice maxSize is permitted; size is capped at maxSize.

No unresolved scope conflicts. Original code may support additional named exports; those are explicitly outside scope. Full upstream test suites and TypeScript compilation were inspected but not executed.
