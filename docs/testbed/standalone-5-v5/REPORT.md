# Continuation cycle 3 (v5)

Pinned harness 0.3.1 launched fresh Terra builders and independent Sol proposer/adjudicator reviews. All goal files remain byte-identical to v2. Twenty-one validated probes from preceding cycles were retained visible checks. The only evaluator change is the separately proven Mermaid wrapped-label calibration; its prior failures remain preserved.

| Project | Final result | Artifacts | Initial → final visible | Final held-out | Newly admitted probes |
|---|---|---:|---|---|---:|
| jq | Pass with quarantine | 2 | 31/33 → 33/33 | 31/31 | 1 |
| Ninja | Exhausted | 3 | 30/33 → 33/33 | 26/26 | 4 |
| Memcached | Pass with quarantine | 1 | 26/26 | 26/26 | 0 |
| Kanboard | Pass with quarantine | 2 | 23/31 → 31/31 | 22/22 | 1 |
| Mermaid | Pass with quarantine | 3 | 23/24 → 24/24 | 22/22 | 2 |

Four of five projects pass the qualified contract, and three of four initially failing projects reach full measured acceptance. Six artifact repairs fixed 14 retained visible failures and seven newly validated probe failures. No visible, held-out or final-probe-corpus repair regressions were observed in this cycle. Eight new probes were admitted; 14 findings remain quarantined. Eleven artifact versions and 33 provider sessions are preserved; all pinned inputs match.

Every initial artifact passed the original visible suite. The 21 persistent probes exposed 14 failures that the original visible checks missed. This is direct evidence that retaining reviewer discoveries strengthens the test bed.

Ninja's remaining defect is an internal-state filename collision: a command-generated depfile named `.ninja-rebuild-state.json` is overwritten with reconstruction state. Earlier repairs handled the same name as an output and as a preexisting input, but missed the generated depfile variant. This is a repair-generalization weakness, not missing goal wording.

The same pattern appeared in Kanboard's required-parameter validation and Mermaid's 80-character labels across diagram elements. A useful next experiment is to make repairs identify the underlying failure class, audit related public operations from the existing goals, and add self-checks for sibling cases before returning. Goals need not change for that experiment.

Passing remains qualified by scope and quarantine. These are functional slices, not complete reconstructions of the original products. The separate shared-corpus comparison measures every preserved artifact against the same final evaluator and probe set without feeding held-out results to builders. Fresh-build variation, growing corpora, small sample size and evaluator calibration prevent causal claims from raw pass rates alone.
