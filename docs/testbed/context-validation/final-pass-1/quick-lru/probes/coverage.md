# quick-lru version 2 coverage

Version 2 retains all 17 registered cases and adds 3 supplemental cases. The frozen reconstruction passed 20/20 cases. The pinned original at `a2190ebdf8e455b95a7138803d274ff5ed57ebcd` passed 20/20 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Execution commands](baseline-commands.log) · [Review evidence](../../runs/quick-lru/iteration-1/review/report.md)

## Registered coverage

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

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| quick-lru-R01 | `expiry` | Refreshing one deadline and overriding another with Infinity preserve values while each expired read removes and reports its original value once. | pass | pass |
| quick-lru-R02 | `evict` | Eviction drops expired and oldest live entries by identity, retains the newest live item, and permits subsequent reuse. | pass | pass |
| quick-lru-R03 | `update` | A repeatedly replaced object-key entry exposes only its latest value across all iteration forms. | pass | pass |

## Coverage boundaries

Exact dual-generation eviction timing and post-promotion order, strict per-access LRU, non-numeric maxAge/coercion, toString/inspect decoration, and TypeScript declarations. Tests allow the capacity retention described by the bundle.

The [review](../../runs/quick-lru/iteration-1/review/report.md) records diagnostic behavior where the requirements leave semantics open.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
