# Functional reconstruction results

Models: fresh `gpt-6.1-terra` builders and separate fresh `gpt-6.1-sol` evaluators. Builders share batch contexts of up to seven independent projects, with instruction-only isolation. Goals describe scoped functionality, not full upstream compatibility.

| Project | Original stable cases | Cycle | Rebuild stable cases | Extra probes | Agrestic hold |
| --- | --- | --- | --- | --- | --- |
| [clsx](projects/clsx/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [clsx](projects/clsx/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [dequal](projects/dequal/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [dequal](projects/dequal/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [dlv](projects/dlv/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [dlv](projects/dlv/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [dset](projects/dset/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [dset](projects/dset/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [flattie](projects/flattie/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [flattie](projects/flattie/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 4 pass | pass |
| [flattie](projects/flattie/evaluator/feature-inventory.md) | 10 pass | 3 | 10 pass | 4 pass | pass |
| [klona](projects/klona/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [klona](projects/klona/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [klona](projects/klona/evaluator/feature-inventory.md) | 10 pass | 3 | 10 pass | 3 pass | pass |
| [mitt](projects/mitt/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [mitt](projects/mitt/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [mitt](projects/mitt/evaluator/feature-inventory.md) | 10 pass | 3 | 10 pass | 3 pass | pass |
| [mri](projects/mri/evaluator/feature-inventory.md) | 11 pass | 1 | 11 pass | 3 pass | pass |
| [mri](projects/mri/evaluator/feature-inventory.md) | 11 pass | 2 | 11 pass | 3 pass | pass |
| [obj-str](projects/obj-str/evaluator/feature-inventory.md) | 9 pass | 1 | 9 pass | 3 pass | pass |
| [obj-str](projects/obj-str/evaluator/feature-inventory.md) | 9 pass | 2 | 9 pass | 3 pass | pass |
| [p-limit](projects/p-limit/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [p-limit](projects/p-limit/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [p-map](projects/p-map/evaluator/feature-inventory.md) | 11 pass | 1 | 11 pass | 2 pass, 1 fail | fail |
| [p-map](projects/p-map/evaluator/feature-inventory.md) | 11 pass | 2 | 11 pass | 3 pass | pass |
| [p-map](projects/p-map/evaluator/feature-inventory.md) | 11 pass | 3 | 11 pass | 3 pass | pass |
| [p-retry](projects/p-retry/evaluator/feature-inventory.md) | 12 pass | 1 | 12 pass | 4 pass | pass |
| [p-retry](projects/p-retry/evaluator/feature-inventory.md) | 12 pass | 2 | 12 pass | 5 pass | pass |
| [p-retry](projects/p-retry/evaluator/feature-inventory.md) | 12 pass | 3 | 12 pass | 5 pass | pass |
| [p-timeout](projects/p-timeout/evaluator/feature-inventory.md) | 12 pass | 1 | 12 pass | 3 pass | pass |
| [p-timeout](projects/p-timeout/evaluator/feature-inventory.md) | 12 pass | 2 | 12 pass | 3 pass | pass |
| [qss](projects/qss/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [qss](projects/qss/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [quick-lru](projects/quick-lru/evaluator/feature-inventory.md) | 11 pass | 1 | 11 pass | 3 pass | pass |
| [quick-lru](projects/quick-lru/evaluator/feature-inventory.md) | 11 pass | 2 | 11 pass | 3 pass | pass |
| [regexparam](projects/regexparam/evaluator/feature-inventory.md) | 11 pass | 1 | 10 pass, 1 fail | 3 pass | fail |
| [regexparam](projects/regexparam/evaluator/feature-inventory.md) | 11 pass | 2 | 10 pass, 1 fail | 3 pass | fail |
| [rosetta](projects/rosetta/evaluator/feature-inventory.md) | 11 pass | 1 | 11 pass | 3 pass | pass |
| [rosetta](projects/rosetta/evaluator/feature-inventory.md) | 11 pass | 2 | 11 pass | 3 pass | pass |
| [templite](projects/templite/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [templite](projects/templite/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [tinydate](projects/tinydate/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [tinydate](projects/tinydate/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |
| [yocto-queue](projects/yocto-queue/evaluator/feature-inventory.md) | 10 pass | 1 | 10 pass | 3 pass | pass |
| [yocto-queue](projects/yocto-queue/evaluator/feature-inventory.md) | 10 pass | 2 | 10 pass | 3 pass | pass |

Stable cases compare the same IDs within a project. Counts across different projects are workload descriptions, not completeness percentages. Extra probes and qualitative judgments are recorded separately in each iteration’s evaluation. Engine holds reflect declared acceptance evidence; they do not establish that untested requirements are correct.

Run from the repository root:

```sh
node --test scripts/testbed/replay.test.mjs
node scripts/testbed/report.mjs
# Re-run a frozen iteration’s Agrestic gate after independently reproducing its evidence:
node scripts/testbed/replay.mjs gate docs/testbed/oss-20/projects/mitt 1
```
