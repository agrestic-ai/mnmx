# Historical candidates on the corrected v2 contract

Independent posthoc v2 frozen suites over unchanged v1 frozen candidates; not original historical scores or live repair feedback

| Version 1 attempt | V2 visible | V2 held-out |
|---|---:|---:|
| 0 | 19/26 | 23/26 |
| 1 | 21/26 | 24/26 |
| 2 | 25/26 | 25/26 |

Every execution used a temporary candidate copy. Original frozen artifacts and v2 checks were verified unchanged before/after execution. Raw stdout, stderr, process exit metadata and parsed results are under `<attempt>/<split>/`. These results do not rewrite version 1 scores and were not used as live repair feedback.

No pass-to-fail regressions occurred between these historical versions on the corrected frozen suites. Exact repaired case IDs and check hashes are in `summary.json`.
