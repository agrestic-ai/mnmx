# p-map scope and execution

Pinned revision `d61b6a33cc1d5533ad5711b435959f3f78c3d2fe` passed 17/17 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 11, 3, 3 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-3 byte for byte. The independent suite comes from iteration-3. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 10 acceptance entries have executed coverage.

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

C08 observes aggregation in a simple synchronous case. B01 forces reverse completion order so a candidate that collects by completion order fails the explicit input-order obligation.

## Coverage boundaries

Streaming and backpressure through pMapIterable, the pMapStop early-stop sentinel, settled and keyed variants, exotic async iterator races, and TypeScript declarations.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
