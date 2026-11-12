# Frozen additional semantic acceptance cases

Established before inspecting iteration 11 candidate. C01–C23 and R01–R04 retain their existing assertions in suite.mjs. Adapters alone may vary. Additional cases below preserve iteration10 scenario assertions, with X01 revised effective iteration11 only. The reference source is evaluator evidence, not a runnable common adapter. Implement adapters without weakening these expectations. Fail requires reproduced observable violation; use unsupported/untested with reasons where instrumentation cannot exercise it. Original implementation is not an oracle.

| ID | Goal | Scenario and required observation |
| --- | --- | --- |
| X01 (revised 11) | series.ratchet; judges | A goal has mechanical min1/target5/noise0 and judge scores3 across 3 dates. Public judge-selected series includes all three judgments and proposes no mechanical ratchet. |
| X10 | goal.unit; records; series | Target-only quantity goal: land2 and observe3 retain quantities in records and series; missing quantity does not block land. |
| X11 | signals.stalled/rollup | Four weekly constant2 lands toward target5 produce stalled on goal and transitive root rollup through statement-only middle. |
| X12 | signals.follow-up; submit.expectation | Land with expected outcome due Jan2, check Jan3: one follow-up and overdue; subsequent observe clears both absent independently overdue file review. |
| X13 | signals.friction | Min2: land2, reject1, override1; one day later lands2, rejections1, rate1/3, blocked count1, open overrides1, oldest24h. |
| X14 | signals.drift/rollup | Falling judge scores5..1 while serving hold passes triggers drift and transitive root rollup; later failing observe suppresses drift. |
| X15 | signals.sizing | Claim estimated4h lands after2h; another estimated1h expires unfinished, release after2h. Sizing retains estimate4, elapsed2 and unfinished expiry. |
| X16 | goal.unit | Refuse agent/runner/engine/bare owners, slash id, malformed date, invalid acceptance entry key, target with predicate. Allow team and role owners. |
| X18 | series.trends | Public judge series with three exactly linear weekly points1..3 targeting5 returns no forecast or a nonzero-width date range, never identical endpoints. Same scenario on baseline too. |
| X19 | signals.drift | Falling judge scores plus passing serving hold and a separate statement-only direct serving goal without records still drift. |
| X20 | git.truth.write/inputs-kept; submit.one-write | Real Git repository: prepare valid submit with active claim and evidence; force actual Git update-ref transaction failure (e.g. lock destination record ref) after evaluation. Outcome may error/conflict, but every workspace/record/claim ref and publicly readable admitted-input set remain as before. Remove failure and fresh request succeeds. Do not substitute memory failure. Document exact injected failure and limits. |
| X21 | series.measure-only; graph; records | Same quantity selector name across differing measure versions or units must not pool incompatible observations into selected trajectory/analysis. Produce records through public engine at each definition revision, reopen/reload as required. Check distinct values and retained provenance. If exact unit identity requirements do not determine public selector semantics, distinguish required separation from API assumption. |
| X22 | series.workspace-less | Workspace-less governing hold G governs two independent workspace goals A/B. Lands measuring G with distinguishable values are visible in G's public selected series; own observation/judgment records also remain independently available. Unrelated workspace C is excluded. Exercise memory and real Git reopen where feasible. |
| X23 | records.trust-ring/shape | Agent actor with absent accountable person, unknown op, another agent, runner, or engine is refused without refs/records changing; registered person succeeds with accountable identity retained. Repeat representative rejection in real Git. |

No numerical completeness claim follows from these bounded cases. Coverage maps must identify untested entries, partial scenarios, inspection-only evidence, and operational pilot goals separately. Quality rubrics are independent evaluator judgments unless pinned judge actually ran.
