# Revised-goals uncoached replay — November 12, 2026

Both fresh builds pass the expanded registered suites. The requested regex failures and shutdown durability gap are resolved in these reconstructions. Independent review discovered an additional ripgrep Unicode capture-name incompatibility, so this is not a claim of full conformance or replay convergence.

| Project | Revised goals | Fresh run | Registered result | Independent review |
|---|---|---|---|---|
| Redis | [context-v3](../context-v3/projects/redis/bundle/goals.json) | iteration 4 | 53/53 pass | [Report](runs/redis/iteration-4/review/report.md) |
| ripgrep | [context-v4](../context-v4/projects/ripgrep/bundle/goals.json) | iteration 5 | 86/86 pass | [Report](runs/ripgrep/iteration-5/review/report.md) |

Redis now explicitly preserves the latest successfully acknowledged state on orderly SIGTERM, including without SAVE and after the most recent SAVE. Deletions, all supported types, binary data and absolute expiry survive correctly. All 49 old cases were retained; the four new cases pass the pinned original and fail the previous fresh reconstruction. Independent review reran all four twice and verified SAVE acknowledgment with a live data-directory copy before shutdown.

Ripgrep now explicitly accepts nested quantifiers such as `^a{2}{2}$` and rejects duplicate capture names both within a pattern and across repeated `-e` alternatives. Those cases and all 86 registered cases pass. Supplemental review passed 11/13 cases twice but found valid capture names containing Unicode numeric characters, such as `alpha²`, falsely rejected. The exact valid-name character grammar remains implicit in the target; raw candidate/reference controls are retained in the review.

Each builder was a separate fresh gpt-6.1-sol/high context and received only the revised bundle and an empty output directory. Isolation was instructional on a shared filesystem. No evaluator cases, prior source, failures or implementation advice were supplied. Local builder tests were followed by freezing, trusted suite execution, and a separate fresh evaluator. No repairs were made after evaluation.

The [Redis diff](runs/redis/iteration-4/goal-refinements.diff), [ripgrep diff](runs/ripgrep/iteration-5/goal-refinements.diff), and [rationale](goal-refinements.md) preserve prior requirements and explain additions. All four bundle-validation tests pass. [Machine-readable result](revised-replay-2026-11-12.json) records identities and outcomes; each run contains pinned goals, frozen archive, suite manifest, measurement, logs and reproducible independent probes. The prior [unrevised replay](fresh-replay-2026-11-12.md) remains intact.
