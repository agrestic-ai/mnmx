# yocto-queue scope and execution

Pinned revision `72a8fa96a9d389765cdf2bb9c6daba8302fc375d` passed 16/16 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 10, 3, 3 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-2 byte for byte. The independent suite comes from iteration-2. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 9 acceptance entries have executed coverage.

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `empty` — New queues have size 0; dequeue and peek on empty return undefined. | C01 | — | — |
| `fifo` — enqueue accepts values and dequeue returns them FIFO, decreasing size. | C02 | — | yocto-queue-B02 |
| `peek` — peek observes the head without removal. | C03 | — | — |
| `values` — undefined, null, false and object identities are preserved. | C04 | — | — |
| `iterate` — Iteration yields FIFO values without consuming them. | C05 | E03 | — |
| `clear` — clear removes all entries and the instance remains reusable. | C06 | — | yocto-queue-B03 |
| `drain` — Fully consuming drain yields FIFO values and empties the queue. | C07 | — | yocto-queue-B01 |
| `partial-drain` — A partial drain consumes only yielded items. | C08, C10 | E01 | — |
| `refill` — Repeated emptying and refilling does not retain stale values. | C09 | E02 | — |

The drain boundary checks distinguish a yielded undefined value from iterator completion. The remaining cases exercise interleaved enqueue/dequeue and reuse after clearing.

## Coverage boundaries

Internal linked representation, asymptotic benchmarks, TypeScript declarations, and concurrent mutation during iteration.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
