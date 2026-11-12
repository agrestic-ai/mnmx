# p-map version 2 coverage

Version 2 retains all 17 registered cases and adds 4 supplemental cases. The frozen reconstruction passed 21/21 cases. The pinned original at `d61b6a33cc1d5533ad5711b435959f3f78c3d2fe` passed 21/21 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Execution commands](baseline-commands.log) · [Review evidence](../../runs/p-map/iteration-1/review/report.md)

## Registered coverage

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `order` — Results preserve input order despite differing completion times and mapper receives indices. | C01 | — | — |
| `empty` — Empty iterable resolves to an empty array. | C02 | — | — |
| `promises` — Input promise values are awaited before mapping. | C03 | E02 | — |
| `bound` — concurrency bounds simultaneous mapper invocations. | C04 | — | — |
| `async-source` — Async iterable sources are accepted. | C05 | — | — |
| `skip` — pMapSkip removes only skipped positions while keeping other result order. | C06 | E01 | p-map-B02 |
| `reject` — By default mapper rejection rejects the returned promise with the original error. | C07 | — | — |
| `aggregate` — stopOnError false runs all items and rejects AggregateError containing failures in input order. | C08 | E03 | p-map-B01 |
| `validate` — Invalid concurrency and non-function mapper reject TypeError. | C09 | — | p-map-B03 |
| `abort` — Already aborted signals reject with the signal reason and do not invoke mapper. | C10, C11 | — | — |

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| p-map-R01 | `async-source` | An asynchronous iterable of promised objects respects the bound and retains surviving identities in input order despite a skipped faster item. | pass | pass |
| p-map-R02 | `reject` | The first mapper error rejects by identity while another mapper is still pending. | pass | pass |
| p-map-R03 | `aggregate` | Mapper failures complete in reverse order and aggregate in input order by identity, while a later successful item still runs. | pass | pass |
| p-map-R04 | `abort` | An already-aborted signal with a null reason rejects with null and leaves the mapper untouched. | pass | pass |

## Coverage boundaries

Streaming and backpressure through pMapIterable, the pMapStop early-stop sentinel, settled and keyed variants, exotic async iterator races, and TypeScript declarations.

The [review](../../runs/p-map/iteration-1/review/report.md) records diagnostic behavior where the requirements leave semantics open.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
