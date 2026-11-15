# Continuation cycle 1 (v3)

Pinned standalone harness 0.3.0 launched live Terra builders and Sol proposer/adjudicator reviews. The five goal bundles remain byte-identical to v2. Seven prior admitted probes were visible regression seeds; Mermaid uses the documented calibrated evaluator. Every build and review execution remains preserved.

| Project | Terminal result | Artifacts | Initial → final visible | Final held-out | New validated probes |
|---|---|---:|---|---|---:|
| jq | Interrupted: invalid acceptance citation | 1 | 30/32 → unchanged | Not reached | 0 |
| Ninja | Exhausted | 3 | 26/29 → 29/29 | 26/26 | 3 |
| Memcached | Pass, with quarantine | 1 | 26/26 | 26/26 | 0 |
| Kanboard | Exhausted | 3 | 22/23 → 23/23 | 22/22 | 4 |
| Mermaid | Pass, with quarantine | 1 | 23/23 | 22/22 | 0 |

Two of five projects passed; zero failed-to-fully-passing repair sequences. Across four artifact repairs, four seeded checks and five newly validated probe failures were fixed. One real probe regression appeared in Ninja's first repair (order-only phony propagation) and was fixed in its second repair. No visible or held-out regressions occurred. The final Ninja state-file collision and Kanboard missing-column-title validation defects remain unresolved. Four ambiguous/scope findings remain quarantined.

jq had three reviewer executions against its one unchanged candidate. Each supplied README prose instead of exact acceptance JSON text. These are protocol failures, not three failed builds. No builder repair was consumed. The next cycle uses harness 0.3.1's schema-bound goal/entry/quote triples; a separate live Sol transport preflight passed.

The cycle preserved nine artifacts and 31 distinct provider sessions. `summary.json` contains per-attempt outcomes, transitions, admissions, quarantines and execution evidence. Every pinned input hash still matches. Raw percentages across cycles are not controlled comparisons because the visible corpus grows. No convergence claim is made.
