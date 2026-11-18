# yocto-queue version 2 coverage

Version 2 retains all 16 registered cases and adds 3 supplemental cases. The frozen reconstruction passed 19/19 cases. The pinned original at `72a8fa96a9d389765cdf2bb9c6daba8302fc375d` passed 19/19 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Execution commands](baseline-commands.log) · [Review evidence](../../runs/yocto-queue/iteration-1/review/report.md)

## Registered coverage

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

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| yocto-queue-R01 | `fifo` | A fixed interleaving of operations on two queues preserves FIFO contents, exact values and size after each operation. | pass | pass |
| yocto-queue-R02 | `partial-drain` | Breaking a destructive drain after undefined and an object leaves remaining entries available to a later drain. | pass | pass |
| yocto-queue-R03 | `iterate` | Two non-destructive iterators advance independently while the queue is unchanged. | pass | pass |

## Maintained retained-storage coverage

`yocto-queue-maintenance-01` exercises the maintained `retained-storage` acceptance entry with a queue that stays at size one between enqueue/dequeue pairs. The probe checks FIFO values over one million pairs and compares the used heap after explicit collection with its post-warmup baseline. A 4 MiB allowance accommodates runtime variation. The archived candidate exceeded the allowance.

## Coverage boundaries

Internal representation, general throughput benchmarks, TypeScript declarations and concurrent mutation during iteration are outside this coverage.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
