# Fresh uncoached replay — November 12, 2026

Redis passed its expanded suite. Ripgrep did not. Each was rebuilt once by a separate fresh agent from the unchanged latest goal bundle in an empty output directory. No previous implementation, evaluator tests, failures, or repair guidance were supplied. Isolation was instructional on a shared filesystem. Outputs were frozen before evaluation and remain unrepaired.

| Project | Goal bundle | Expanded suite | Engine verdict | Independent review |
|---|---|---|---|---|
| Redis | v2, unchanged | 49/49 pass | pass | [Report](runs/redis/iteration-3/review/report.md) |
| ripgrep | v3, unchanged | 84/86 pass | fail | [Report](runs/ripgrep/iteration-4/review/report.md) |

Ripgrep independently reproduced two implementation failures: valid nested quantifiers such as `^a{2}{2}$` are rejected, while duplicate capture names within a pattern or across repeated `-e` options are accepted. The new leading-literal-bracket case passes. These failures were not repaired or fed back to the builder.

Redis also passed three supplemental probes; ripgrep passed seven. Redis restores the last explicit SAVE but loses later writes on orderly shutdown. The goal's unqualified shutdown clause leaves a durability interpretation risk, so the registered pass does not establish general shutdown persistence. Both review reports retain the exact requirements, raw observations, source identities, and reproduction commands.

This new replay does not reproduce the previous repaired cohort's full pass and does not establish goals-only convergence. The earlier completion audit remains historical evidence for its selected artifacts. [Machine-readable result](fresh-replay-2026-11-12.json) records these new artifacts.
