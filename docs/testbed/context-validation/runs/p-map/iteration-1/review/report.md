# p-map independent reconstruction review

The frozen candidate passed 17/17 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `d61b6a33cc1d5533ad5711b435959f3f78c3d2fe` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/p-map/coverage.md)

| Execution | Frozen candidate | Pinned original |
| --- | ---: | ---: |
| Stable | 11/11 | 11/11 |
| Independent | 3/3 | 3/3 |
| Breadth | 3/3 | 3/3 |
| Supplemental | 4/4 | 4/4 |
| **Versioned total** | **21/21** | **21/21** |

The review also ran 2 diagnostic cases outside the versioned gate. Both implementations rejected with the exact reason while one mapper was still pending in R05.

The versioned suite passed through Agrestic with a zero-repair budget.

## Findings

- **p-map-R06 (scope ambiguity).** After mapper rejection the pinned original calls the source iterator’s return method and enters its finally block. The candidate rejects with the same error and leaves the generator suspended. The bundle covers the mapper’s rejection identity and omits iterator closure on error.

Fresh process reruns reproduced every reported divergence. The versioned suite retains checks grounded in the bundle even when the pinned original fails.

## Supplemental checks

- **p-map-R01** · An asynchronous iterable of promised objects respects the bound and retains surviving identities in input order despite a skipped faster item.
- **p-map-R02** · The first mapper error rejects by identity while another mapper is still pending.
- **p-map-R03** · Mapper failures complete in reverse order and aggregate in input order by identity, while a later successful item still runs.
- **p-map-R04** · An already-aborted signal with a null reason rejects with null and leaves the mapper untouched.
