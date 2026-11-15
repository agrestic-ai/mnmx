# Legacy Kanboard rescore on frozen v2 checks

Each v1 frozen artifact was copied to a fresh temporary directory before running both v2 suites. No candidate, old run, v2 goal or v2 check was edited. These results are excluded from live-agent feedback and do not replace original scores. Every process exited0; no infrastructure errors occurred. Exact commands, times, stdout/stderr, parsed results and file identity verification are retained.

| v1 attempt | v2 visible | v2 held-out | Failures |
|---|---:|---:|---|
|0|21/22|21/22|18: omitted column update defaults|
|1|20/22|20/22|19 and20: mixed-status order and closed move/reopen|
|2|20/22|20/22|19 and20: mixed-status order and closed move/reopen|

Under the common corrected contract, repair1 fixed defaults but introduced two ordering regressions in each split; repair2 retained those failures. The pinned original itself fails case19 under the intentional single-order invariant; this is recorded in the v2 original baseline and must not be confused with an evaluator defect. Case20 passes the original and initial candidate, then fails both repairs.
