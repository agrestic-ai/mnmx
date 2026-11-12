# templite independent reconstruction review

The frozen candidate passed 16/16 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `b402daee7f92a2795d8c10af775ed1853b217db4` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/templite/coverage.md)

| Execution | Frozen candidate | Pinned original |
| --- | ---: | ---: |
| Stable | 10/10 | 10/10 |
| Independent | 3/3 | 3/3 |
| Breadth | 3/3 | 3/3 |
| Supplemental | 3/3 | 3/3 |
| **Versioned total** | **19/19** | **19/19** |

One diagnostic case ran outside the versioned gate.

The versioned suite passed through Agrestic with a zero-repair budget.

## Findings

- **templite-R04 (scope ambiguity).** The candidate uses explicit String conversion and renders a Symbol. The pinned original uses the String.replace callback result conversion, which throws for symbols. The bundle’s ordinary string-conversion wording does not pick between these operations for Symbol values.

Fresh process reruns reproduced every reported divergence. The versioned suite retains checks grounded in the bundle even when the pinned original fails.

## Supplemental checks

- **templite-R01** · Repeated Unicode paths and sparse array indices render independently while nullish intermediate values resolve empty.
- **templite-R02** · String coercion gets the string hint and inserted braces or replacement markers stay literal.
- **templite-R03** · Non-placeholder single braces and line endings remain byte-for-byte unchanged around ordinary placeholders.
