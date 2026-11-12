# regexparam independent reconstruction review

The frozen candidate passed 17/17 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `d05da2631beb7c5620774dae207cb09c7cbf24cc` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/regexparam/coverage.md)

| Execution | Frozen candidate | Pinned original |
| --- | ---: | ---: |
| Stable | 11/11 | 11/11 |
| Independent | 3/3 | 3/3 |
| Breadth | 3/3 | 3/3 |
| Supplemental | 4/4 | 4/4 |
| **Versioned total** | **21/21** | **21/21** |

One diagnostic case ran outside the versioned gate.

The versioned suite passed through Agrestic with a zero-repair budget.

## Findings

- **regexparam-R05 (scope ambiguity).** The candidate treats the entire suffix-bearing segment as optional and the original accepts a bare suffix while requiring the segment. The bundle describes trailing optional segments and .mp4 suffixes separately.

Fresh process reruns reproduced every reported divergence. The versioned suite retains checks grounded in the bundle even when the pinned original fails.

## Supplemental checks

- **regexparam-R01** · Multiple named parameters capture nonempty values in order and reject wrong, missing or extra segments.
- **regexparam-R02** · Loose optional routing admits a complete parent segment and nested paths while preserving the capture boundary.
- **regexparam-R03** · Injection removes absent optional and wildcard segments, preserves required markers and suffixes, and keeps literal trailing slash.
- **regexparam-R04** · A literal .mp4 suffix accepts a dotted stem and rejects the same text with a non-dot separator or extra segment.
