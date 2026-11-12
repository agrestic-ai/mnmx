# Live Terra/Sol cohort results

Fixed goals and registered cases; fresh initial Terra builds and independent live Sol reviews. Repairs are feedback-assisted. Every attempt is retained.

| Project | Attempts | Initial cases | Final cases | Final review | Result | Repair regressions |
| --- | --- | --- | --- | --- | --- | --- |
| [p-map](projects/p-map/run/driver.json) | 2 | 13/14 | 14/14 | pass | pass | 0 |
| [regexparam](projects/regexparam/run/driver.json) | 2 | 13/14 | 14/14 | pass | pass | 0 |

Repair successes count initially failing fixed-case suites that finish accepted. Review corrections are separately counted when an initially green candidate is rejected by a reviewer and later accepted with byte-identical artifact files; these are not code repairs.

Case counts are observations within each fixed suite, not completeness percentages. Review judgments are separate from mechanical engine verdicts. `summary.json` contains all same-ID transitions and comparisons with historical artifacts, including repaired and regressed cases. Shared-filesystem isolation is instructional; model dispatch provenance comes from the coordinator and tool runs, not cryptographic model identity.
