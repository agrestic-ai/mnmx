# Continuation cycle 2 (v4)

Harness 0.3.1, live Terra builds and Sol reviews. Goal bytes remain identical to v3/v2. Fourteen validated probes from earlier cycles were visible seeds. The original baseline passed 265/267, with only the documented Kanboard ordering exceptions.

| Project | Raw result | Artifacts | Initial → final visible | Final held-out | Newly admitted probes |
|---|---|---:|---|---|---:|
| jq | Pass with quarantine | 2 | 31/32 → 32/32 | 31/31 | 1 |
| Ninja | Pass with quarantine | 2 | 29/32 → 32/32 | 26/26 | 1 |
| Memcached | Pass | 1 | 26/26 | 26/26 | 0 |
| Kanboard | Exhausted | 3 | 22/27 → 27/27 | 22/22 | 4 |
| Mermaid | Exhausted: held-out failure | 2 | 21/23 → 23/23 | 21/22 | 1 |

Three of five raw final passes; two complete failed-to-passing repair sequences (jq, Ninja), versus none in v3. Five artifact repairs fixed 11 visible cases, one held-out case and six validated probe failures. No repair regressions occurred in the measured corpus. The final Kanboard finding is missing required `position` in moveTaskPosition; it remains unresolved. Mermaid's wrapped-label extraction failure is being independently calibrated; the raw result is preserved.

Ten artifacts and 29 provider sessions are preserved. Seven new probes were admitted and 11 findings quarantined. All pinned input hashes match. jq's live schema-bound citations succeeded with zero citation protocol failures, after three such failures on the unchanged v3 candidate. This is a successful infrastructure fix; stochastic fresh builds and expanding corpora prevent causal claims about overall repair-rate improvement from raw percentages alone.

See `summary.json` for exact fix/regression mappings and preserved per-session evidence. The separate final common-corpus comparison supplies like-for-like measurements. Held-out failure details were not sent to builders.

## Evaluator calibration addendum

The separate `../standalone-iterations/calibration/mermaid-wrapped-labels/` browser proof confirms Mermaid's held-out failure was a false negative: the full label spans adjacent SVG text siblings. Under the revised extractor, the same preserved final artifact passes all 44 contract checks. Missing, hidden, clipped, and separated fragments still fail. This supports 4/5 calibrated project passes, while the raw 3/5 result above is unchanged. Node-box text overflow remains a visual-quality limitation outside this SVG-containment assertion.

## Later common-corpus evidence

The final v5 probe corpus reveals an additional v4 repair regression: Mermaid's initial artifact passes the 80-character note containment probe, but its repaired artifact fails it. This case was discovered later, so the contemporaneous no-regression result above remains unchanged. The shared overlay records the regression and v4's 2/5 common-corpus project acceptance separately.
