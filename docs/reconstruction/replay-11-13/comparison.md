# Series comparison and reliability limits

The unit of comparison is the same stable case, not the raw count across different suites. C01–C23/R01–R04 and X01/X10–X16/X18–X23 have fixed semantics across11–13. X01 was revised effective11. X24 is new effective13 after a default-selection clarification; historical results are not retroactively reclassified.

| Evidence | Iteration11 | Iteration12 | Iteration13 |
| --- | --- | --- | --- |
| Goal input | Clarifies X01/X18/X19 | Identical hashes to11 | Adds default-selection outcome contract |
| Mechanical holds | 6pass/10fail | 6pass/10fail | 16pass |
| Missing own-test entry demonstrations | 52 | 36 | 0 |
| Passing own tests | 49 | 67 | 105 |
| Fixed C/R cases | 27pass | 27pass | 27pass |
| Fixed extras | 14pass | 14pass | 14pass |
| X24 default identity | Not a frozen case | Not a frozen case | pass; original fails |
| Evaluator quality narrative/essential/focus/fidelity/cost/faithful | 4/4/4/4/1/3 | 4/4/4/4/1/3 | 4/4/3/4/1/3 |

Quality scores are separate evaluator judgments, not pinned model runs. Missing tag counts are deterministic mechanical evidence, not claims that every corresponding feature is absent. Per-goal coverage and audited test assertions live in each cycle's reports. Pilots and exhaustive production/process/statistical behavior remain untested.

Cycles11/12 show repeated bounded behavioral success on unchanged inputs. They do not establish full reconstruction reliability: both fail mandatory shipped-test demonstrations and inspected incremental-cost requirements. Cycle13 changes inputs and cannot by itself provide the additional unchanged-input confirmation required for convergence. The stated cap is three complete cycles; stopping at it is not success.

Original baselines pass16 mechanical holds and27 stable cases. X10/X11 remain original defects. X24 makes omitted-unit silent pooling an explicit baseline failure effective13. Original implementation is evidence, never the acceptance oracle; no original engine edits occurred.

All three complete cycles and fresh reproduction scripts finished. Stop at cap: no full convergence. The final input goal tests/typecheck and original126-test suite passed; root independently verified archive identities, manifest equality11/12, final manifest versus live goals, and JSON counts in root-verification.json. No original engine source changes, commits or publication.
