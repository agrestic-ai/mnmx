# Live Terra/Sol cohort results

Fixed goals and registered cases; fresh initial Terra builds and independent live Sol reviews. Repairs are feedback-assisted. Every attempt is retained.

| Project | Attempts | Initial cases | Final cases | Final review | Result | Repair regressions |
| --- | --- | --- | --- | --- | --- | --- |
| [clsx](projects/clsx/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |
| [dequal](projects/dequal/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |
| [dlv](projects/dlv/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |
| [dset](projects/dset/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |
| [flattie](projects/flattie/run/driver.json) | 1 | 14/14 | 14/14 | pass | pass | 0 |
| [klona](projects/klona/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |
| [mitt](projects/mitt/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |
| [mri](projects/mri/run/driver.json) | 1 | 14/14 | 14/14 | pass | pass | 0 |
| [obj-str](projects/obj-str/run/driver.json) | 1 | 12/12 | 12/12 | pass | pass | 0 |
| [p-limit](projects/p-limit/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |
| [p-map](projects/p-map/run/driver.json) | 1 | 14/14 | 14/14 | pass | pass | 0 |
| [p-retry](projects/p-retry/run/driver.json) | 1 | 17/17 | 17/17 | pass | pass | 0 |
| [p-timeout](projects/p-timeout/run/driver.json) | 1 | 15/15 | 15/15 | pass | pass | 0 |
| [qss](projects/qss/run/driver.json) | 2 | 13/13 | 13/13 | pass | pass | 0 |
| [quick-lru](projects/quick-lru/run/driver.json) | 1 | 14/14 | 14/14 | pass | pass | 0 |
| [regexparam](projects/regexparam/run/driver.json) | 2 | 14/14 | 14/14 | pass | pass | 0 |
| [rosetta](projects/rosetta/run/driver.json) | 1 | 14/14 | 14/14 | pass | pass | 0 |
| [templite](projects/templite/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |
| [tinydate](projects/tinydate/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |
| [yocto-queue](projects/yocto-queue/run/driver.json) | 1 | 13/13 | 13/13 | pass | pass | 0 |

Repair successes count initially failing fixed-case suites that finish accepted. Review corrections are separately counted when an initially green candidate is rejected by a reviewer and later accepted with byte-identical artifact files; these are not code repairs.

Case counts are observations within each fixed suite, not completeness percentages. Review judgments are separate from mechanical engine verdicts. `summary.json` contains all same-ID transitions and comparisons with historical artifacts, including repaired and regressed cases. Shared-filesystem isolation is instructional; model dispatch provenance comes from the coordinator and tool runs, not cryptographic model identity.
