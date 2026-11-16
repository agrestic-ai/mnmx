# Further iteration 1 of at most 10: v6

Harness 0.4.0 uses opt-in failure-class repair guidance. Initial builds remain goals-only; repairs are coached from visible failures and validated reviewer evidence. Goals remain byte-identical to v2; all 29 prior admitted probes are retained. All five projects pass their contemporaneous corpus; jq, Ninja, Kanboard and Mermaid repair to acceptance. Ten frozen artifact versions are preserved.

There are three newly admitted probes and 13 quarantined findings. This is not convergence. Paired-study probes discovered separately are not included in the raw v6 scores and will join the next cohort and final shared-corpus comparison.

Diagnostic repair reports revealed two handoff limitations: inherited retained probes were available only as visible case descriptions, and HTTP self-checks failed with `listen EPERM` under builder sandbox settings. The independent outer harness still executed all registered checks. These reports are model claims, not independent acceptance evidence. The next version supplies only explicitly registered visible probe source to repair requests and opts into network access for repairs; initial build requests, goals, held-out contents and repair budgets stay fixed.

Raw outcomes and exact source/session identities are in summary.json, cycle-summary.json, and immutable run stages. No historical result is rewritten by later findings.
