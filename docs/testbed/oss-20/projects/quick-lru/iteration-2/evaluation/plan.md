# Independent evaluation plan

Written from the iteration-2 bundle and acceptance cases before reading frozen source or builder reports.

Run the unchanged stable evaluator and every iteration-1 independent probe on the frozen build and frozen original, preserving IDs and recording exact commands and plain result arrays. Re-run every non-pass before judging it against the contract. Compare only matching IDs. Review implementation quality separately from functional results; no pinned judge is run. Keep frozen inputs, suites, and engine immutable.

- C01: quick-lru-validate/validate: Nonpositive maxSize throws TypeError.
- C02: quick-lru-values/values: set/get/has preserve arbitrary key and value identity, including undefined values.
- C03: quick-lru-delete/delete: delete reports removal and clear empties the cache without eviction callback.
- C04: quick-lru-update/update: Replacing a key exposes only the latest value and one visible entry.
- C05: quick-lru-pressure/pressure: Sustained insertion evicts old untouched keys and reported size stays within target.
- C06: quick-lru-expiry/expiry: Per-item maxAge overrides default, expired reads remove entries and notify eviction.
- C07: quick-lru-ttl/ttl: expiresIn returns undefined for missing, Infinity for immortal and remaining time for expiring entries without deleting.
- C08: quick-lru-iteration/iteration: Unpromoted entries enumerate oldest first through entries and reverse through entriesDescending; forEach gets value,key,cache.
- C09: quick-lru-resize/resize: Shrinking removes oldest entries and updates maxSize; invalid resize throws.
- C10: quick-lru-evict/evict: evict removes oldest entries with callbacks but keeps at least one live item.
- C11: quick-lru-values/values: Cache preserves Map subclass identity and constructor capacity/age properties.

Scope requirements:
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
