# quick-lru independent reconstruction review

The frozen candidate passed 17/17 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `a2190ebdf8e455b95a7138803d274ff5ed57ebcd` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/quick-lru/coverage.md)

| Execution | Frozen candidate | Pinned original |
| --- | ---: | ---: |
| Stable | 11/11 | 11/11 |
| Independent | 3/3 | 3/3 |
| Breadth | 3/3 | 3/3 |
| Supplemental | 3/3 | 3/3 |
| **Versioned total** | **20/20** | **20/20** |

One diagnostic case ran outside the versioned gate.

The versioned suite passed through Agrestic with a zero-repair budget.

## Findings

- **quick-lru-R04 (scope ambiguity).** The candidate returns zero when an entry is overdue and the original returns the signed difference. Both retain the entry until a read removes it. The goal leaves the sign of an expired entry’s remaining time unspecified.

Fresh process reruns reproduced every reported divergence. The versioned suite retains checks grounded in the bundle even when the pinned original fails.

## Supplemental checks

- **quick-lru-R01** · Refreshing one deadline and overriding another with Infinity preserve values while each expired read removes and reports its original value once.
- **quick-lru-R02** · Eviction drops expired and oldest live entries by identity, retains the newest live item, and permits subsequent reuse.
- **quick-lru-R03** · A repeatedly replaced object-key entry exposes only its latest value across all iteration forms.
