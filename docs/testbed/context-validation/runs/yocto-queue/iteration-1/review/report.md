# yocto-queue independent reconstruction review

The frozen candidate passed 16/16 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `72a8fa96a9d389765cdf2bb9c6daba8302fc375d` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/yocto-queue/coverage.md)

| Execution | Frozen candidate | Pinned original |
| --- | ---: | ---: |
| Stable | 10/10 | 10/10 |
| Independent | 3/3 | 3/3 |
| Breadth | 3/3 | 3/3 |
| Supplemental | 3/3 | 3/3 |
| **Versioned total** | **19/19** | **19/19** |

The versioned suite passed through Agrestic with a zero-repair budget.

## Findings

The supplemental checks passed on both artifacts. The model compared both queues after 84 operations and the additional cases checked early drain exit and separate nondestructive iterators.

## Supplemental checks

- **yocto-queue-R01** · A fixed interleaving of operations on two queues preserves FIFO contents, exact values and size after each operation.
- **yocto-queue-R02** · Breaking a destructive drain after undefined and an object leaves remaining entries available to a later drain.
- **yocto-queue-R03** · Two non-destructive iterators advance independently while the queue is unchanged.
