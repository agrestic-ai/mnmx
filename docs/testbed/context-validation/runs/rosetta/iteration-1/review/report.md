# rosetta independent reconstruction review

The frozen candidate passed 17/17 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `0c6d10f2785a59c963ee8557c817b6c5b6c27fed` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/rosetta/coverage.md)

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

- **rosetta-R04 (scope ambiguity).** The original treats a single-braced expression as literal and the candidate interpolates it. The registered templates use double braces and the bundle leaves other brace syntax implicit.

Fresh process reruns reproduced every reported divergence. The versioned suite retains checks grounded in the bundle even when the pinned original fails.

## Supplemental checks

- **rosetta-R01** · Live tables stay identical across set calls and preserve shallow replacement, locale override and instance isolation.
- **rosetta-R02** · Callbacks receive the original object and may return an object or the exact thrown error without transforming it.
- **rosetta-R03** · Missing params and missing nested values yield empty text, while literal replacement markers, zero and false are preserved.
