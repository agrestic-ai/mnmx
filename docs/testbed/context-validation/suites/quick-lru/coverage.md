# quick-lru scope and execution

Pinned revision `a2190ebdf8e455b95a7138803d274ff5ed57ebcd` passed 17/17 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 11, 3, 3 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-2 byte for byte. The independent suite comes from iteration-2. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 10 acceptance entries have executed coverage.

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `validate` — Nonpositive maxSize throws TypeError. | C01 | — | — |
| `values` — set/get/has preserve arbitrary key and value identity, including undefined values. | C02, C11 | E01 | — |
| `delete` — delete reports removal and clear empties the cache without eviction callback. | C03 | — | — |
| `update` — Replacing a key exposes only the latest value and one visible entry. | C04 | — | — |
| `pressure` — Sustained insertion evicts old untouched keys and reported size stays within target. | C05 | — | — |
| `expiry` — Per-item maxAge overrides default, expired reads remove entries and notify eviction. | C06 | E02 | quick-lru-B02 |
| `ttl` — expiresIn returns undefined for missing, Infinity for immortal and remaining time for expiring entries without deleting. | C07 | — | — |
| `iteration` — Unpromoted entries enumerate oldest first through entries and reverse through entriesDescending; forEach gets value,key,cache. | C08 | — | quick-lru-B01 |
| `resize` — Shrinking removes oldest entries and updates maxSize; invalid resize throws. | C09 | E03 | — |
| `evict` — evict removes oldest entries with callbacks but keeps at least one live item. | C10 | — | quick-lru-B03 |

C11 verifies the Map subclass and configuration getters. B01 uses unpromoted entries below capacity to avoid fixing the order of internal generations. B02 waits beyond expiry and then checks the difference between TTL observation and expiration by read.

## Coverage boundaries

Exact dual-generation eviction timing and post-promotion order, strict per-access LRU, non-numeric maxAge/coercion, toString/inspect decoration, and TypeScript declarations. Tests allow the capacity retention described by the bundle.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
