# Independent evaluation plan

Written before inspecting frozen source or builder report. Inputs: iteration goals and acceptance cases only.

Run the preserved stable evaluator against frozen candidate and independently extracted original; inspect every mapped status. Add at least three independently designed edge/negative cases within stated goals, run against both, and distinguish clear requirement failures from baseline defects and unstated compatibility expectations. Do not assess source similarity.

## Requirement scope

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

## Stable cases

- C01: Nonpositive maxSize throws TypeError.
- C02: set/get/has preserve arbitrary key and value identity, including undefined values.
- C03: delete reports removal and clear empties the cache without eviction callback.
- C04: Replacing a key exposes only the latest value and one visible entry.
- C05: Sustained insertion evicts old untouched keys and reported size stays within target.
- C06: Per-item maxAge overrides default, expired reads remove entries and notify eviction.
- C07: expiresIn returns undefined for missing, Infinity for immortal and remaining time for expiring entries without deleting.
- C08: Unpromoted entries enumerate oldest first through entries and reverse through entriesDescending; forEach gets value,key,cache.
- C09: Shrinking removes oldest entries and updates maxSize; invalid resize throws.
- C10: evict removes oldest entries with callbacks but keeps at least one live item.
- C11: Cache preserves Map subclass identity and constructor capacity/age properties.

## Additional coverage

Exercise boundary values, asynchronous failures, repeated reuse, and identity preservation where applicable. Gate only stated requirements; document implementation quality separately. Preserve frozen artifacts and suite.
