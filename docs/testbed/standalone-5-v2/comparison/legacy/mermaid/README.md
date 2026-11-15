# Legacy Mermaid rescore on frozen v2 checks

Each v1 frozen artifact was copied to a fresh temporary directory before running both v2 suites. No candidate, old run, v2 goal or v2 check was edited. These results are excluded from live-agent feedback and do not replace original scores. Every process exited0; no infrastructure errors occurred. Exact commands, times, stdout/stderr, parsed results and file identity verification are retained.

| v1 attempt | Raw v2 visible | Raw v2 held-out | Qualified held-out |
|---|---:|---:|---:|
|0|18/22|18/22|18/21|
|1|18/22|19/22|18/21|
|2|19/22|19/22|18/21|

**Evaluator qualification:** heldout-12-v2 has incorrect metadata: its actual label is `Poll until ready`, but its loopLabels field lists `Retry`. It still rejects combined `loop Poll until ready` text, contrary to the corrected goal. This was exposed by legacy artifact replay after live v2 inputs froze. Raw evidence is preserved and live inputs were not changed. Exclude this case from claims of repair improvement; qualification.json supplies adjusted denominators. The visible12-v2 correction works and all three old candidates pass it.

On valid matched cases, repair1 changed no outcomes. Repair2 fixed visible19 (quoted-arrow parsing) and21 (long note clipping), and heldout19 (quoted-arrow parsing), but regressed malformed-bracket case14 in both splits. Long-label geometry and the combined numeric-ID/apostrophe case remain failing throughout. The raw heldout12-v2 transition is a checker artifact, not a functional repair.
