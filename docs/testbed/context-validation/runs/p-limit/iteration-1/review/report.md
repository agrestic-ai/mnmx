# p-limit independent reconstruction review

The frozen candidate passed 16/16 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `a8a6fbec4e0e866d6d779b10889bb4f5567e70eb` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/p-limit/coverage.md)

| Execution | Frozen candidate | Pinned original |
| --- | ---: | ---: |
| Stable | 10/10 | 10/10 |
| Independent | 3/3 | 3/3 |
| Breadth | 3/3 | 3/3 |
| Supplemental | 3/3 | 3/3 |
| **Versioned total** | **19/19** | **19/19** |

The versioned suite passed through Agrestic with a zero-repair budget.

## Findings

The supplemental checks passed on both artifacts. Manual gates exercised shared mapper capacity, rejection recovery after a rejected resize, and reuse after two clears while work remained active.

## Supplemental checks

- **p-limit-R01** · A Set mapper preserves order and identity despite reverse completion and shares limiter capacity with direct work.
- **p-limit-R02** · An invalid resize preserves the configured bound and queued task, which later runs after the active task rejects.
- **p-limit-R03** · Clearing twice during active work leaves it alone and the limiter serves newly submitted work.
