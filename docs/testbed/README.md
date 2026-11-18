# Testbed research archive

The maintained testbed lives in [`testbed/`](../../testbed/README.md).
Use it for current generated programs, independent validation, and regeneration.
This directory preserves the evidence from earlier experiments; it is not the
canonical working copy of a project.

## Results worth reading first

| Question | Finding | Evidence |
| --- | --- | --- |
| How does the harness compare with a simpler loop? | In the regexparam pilot, both arms required two repairs and passed all 12 fresh checks. Each used six Sol 6.2 calls. | [Measured pilot](matched-comparison/PILOT.md) · [Protocol](matched-comparison/README.md) |
| Did repairs improve the five standalone reconstructions? | V5 scored 317/328 and v15 scored 328/328 when rescored on the same final corpus. Four v15 projects required coaching. | [Common-corpus comparison](standalone-iterations/REPORT-up-to-10.md) · [V15 outcomes](standalone-5-v15/cycle-summary.json) |
| Did broader repair instructions help Ninja? | On one matched starting artifact, targeted repair finished at 65/66 and failure-class repair at 64/66. Each missed behavior the other reviewer discovered. | [Paired Ninja experiment](standalone-paired-repairs-v1/REPORT.md) |
| What did a passing ledger gate miss? | Both round-two runs passed. Independent diagnostics still failed for three Kanboard cases and two Mermaid cases. The migration classified three observations as required and two as ambiguous. | [Run results and failure descriptions](scope-ledger-live-v1/REPORT.md) · [Scope decisions and replay](scope-ledger-migration-v1/README.md) · [Repaired successor candidates](compatibility-repairs/README.md) |

## Historical cohorts

| Archive | Contents |
| --- | --- |
| [Scope ledger migration](scope-ledger-migration-v1/README.md) | Mermaid reviewer browser access, five mapped differences, prepared configs and archive replay |
| [oss-20](oss-20/README.md) | Initial twenty-project reconstruction cohort |
| [live-20](live-20/results.md) | Build, check, repair runs |
| [deep-5](deep-5/results.md) | Five larger behavioral slices |
| [large-3](large-3/results.md) | Redis, ripgrep, and Excalidraw compatibility slices |
| [context-v1](context-v1/README.md) | Inherited context and protected acceptance migration |
| context-v2, context-v3, context-v4 | Subsequent frozen requirements |
| [context-validation](context-validation/README.md) | Independent suites, frozen candidates, reviews, and reruns |
| [Feedback loop](feedback-loop.md) | Harness method and bounded repair protocol |

Results describe the exact recorded candidate and suite, not a claim of full
upstream compatibility. Preserve original snapshots and attribution. Historical
absolute paths, local runtime locations, and logs may need interpretation when
reproducing an old experiment. Maintained testbed commands resolve paths from
the checkout instead.
