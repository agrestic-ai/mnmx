# Iteration 5 independent evaluation

The exercised portions of all shared cases C01–C23 pass. This is a bounded result, not exhaustive conformance or a convergence claim. No executed material divergence was reproduced. Cases with broad requirements have explicit partial-coverage notes in `case-results.json` and below. Candidate source was read only after the parent announced the freeze. The evaluator did not read old evaluations/reconstructions, contact the builder, import candidate tests, or edit the candidate. Isolation was instruction-only on a shared filesystem.

## Evidence and reproduction

Run with Node 26.13.0:

```sh
node independent-probes.mjs /path/to/extracted/reconstruction5
```

The public entry is the built `dist/index.js`; build the frozen candidate first if the archive does not contain `dist`. The runner takes a target directory, creates disposable real bare Git repositories, writes `case-results.json` next to itself, and exits nonzero only on a harness error. Individual requirement failures are recorded without aborting later cases. `probe-output.txt` captures this run. No baseline execution was performed by this evaluator; parent-owned measurement/baseline evidence is separate.

| Cases | Executed evidence | Remaining limits |
| --- | --- | --- |
| C01–C05 | Combined facets, unknown evidence, judgment-source refusal, designated approval signers, agent accountability, independent graph cycles and mixed edges | Combined facets checked for eligibility; not every lifecycle/owner representation |
| C06 | Tightening, attribution, open thresholds, input/version/unit identities | Open choices and complex sibling-bound compositions inspected, not exhaustively executed |
| C07 | Missing, tampered, wrong-state, self-attested and crashed measurement | Not every malformed serialization |
| C08 | Invalid same-chain batches and same-tip competing writers in memory and real Git, with unchanged state on invalid batch | No process-level stress test |
| C09 | Two-target success/rejection, signatures, union holds, complete retry | In-memory public submit journey |
| C10 | Real Git workspace-ref lock failure exhausts without head/records mutation; memory callback failure rolls back | Every independent record/claim write-failure location was not separately injected |
| C11 | First wins, holder-only checkpoint, exact expiry, release/reacquire restores land authority | Memory journey |
| C12 | Real Git authorization holds all three ref lock files; expiry before authorization aborts with records/head/claim unchanged; expiry immediately after successful authorization permits commit; replaced token rejected | Controlled logical clock at actual Git callback boundary, not a wall-clock soak test; replacement CAS inspected in Git |
| C13 | Stale-base carry-forward, old evidence unknown, fresh evidence lands, genuine conflict recorded | Memory merge; real Git merge-tree not independently executed |
| C14 | Head movement causes internal fresh-candidate evaluation and rejects stale evidence; explicit bounded exhaustion preserves state | Record-tip-only movement not separately injected |
| C15–C16 | Check is write-free; expired override eligibility agrees with submit; failing repair cannot re-bypass; passing repair lands | No large concurrent override history |
| C17 | Transitive/secondary-target operator self-scoring refused, independent runner judgment retains criteria | Runner self-scoring variant inspected; no concurrent judgment/land race probe |
| C18 | Workspace-less goal exposes own judgments and governed workspace measure series | Single governed workspace |
| C19–C20 | Tightening stales certification; unchanged-head observe recertifies; expected next review; chain alteration/signature/order/duplicate detection; exports | No independent package consumer build here (parent measurement owns that) |
| C21 | Selected quantity excludes unrelated quantity/judgment; explicit judge revision selection isolates definition revisions | Default multi-revision presentation not separately assessed |
| C22 | Meaningful independent judge/operator and operator/operator summaries separately; other goal/head/revision records do not pair | Formula is implementation-defined; exact returned shape only adapter glue |
| C23 | Old statement and criteria snapshot survive current goal edit; new judgment uses new criteria | Snapshot design accepted; no immutable-reference design assumed |

## Classification

No goal refinement is warranted by these passing probes. They demonstrate the clarified authorization-time and historical-provenance contracts without requiring the baseline's API or internal structure. Atomic rejection after pre-authorization expiry and valid commit after post-authorization expiry are both accepted outcomes under `claims`.

Unexecuted branches above are **evidence limitations**, not implementation failures or specification gaps. The source shows a focused implementation of the required contract; inspection alone cannot establish all statistical behavior or concurrency schedules. The changed API, compact records, explicit series selectors, and mean absolute score differences are **different valid designs**. Neither absolute export/helper names nor a particular calibration formula were used as acceptance requirements.

## Remaining requirement inspection

- Package constraints: `package.json` declares `@agrestic/engine`, ESM, MIT, `dist/index.js` and typed `dist/index.d.ts`, and no runtime dependencies. `src/index.ts:2–14` exports every conceptual surface. Parent handles build, pack and consumer measurements.
- Headlessness: all source modules were read; no CLI, server, internal agent executor or scheduler was present. Engine offers state/read/write coordination.
- Ownership: `goal.ts:19–21` requires an owner and live-goal review; `graph.ts:34–50` carries the imposing owner and mechanically detects loosening. Owner-mediated goal-set acceptance beyond the supplied harness boundary was not independently exercised.
- Statistics: `series.ts:5–23` implements median smoothing, same-head noise spread, pairwise median slopes and slope-quantile interval, ranged forecast, and a returned ratchet proposal. These are source-inspection conclusions; confidence-interval calibration, noise response and forecast statistical quality were not validated with synthetic distributions.
- Signals: `signals.ts:7–16` exposes stalled, drift, friction, sizing, calibration and follow-up by purpose reachability. Calibration has executed evidence in C22. The other signals' detailed semantics remain inspection-only and should not be reported as acceptance passes.

## Independent qualitative rubric judgments

These are evaluator judgments, **not runs of the pinned judge model**. All production modules were read; these scores are separate from behavioral results.

| Goal | Score | Deciding evidence and limits |
| --- | --- | --- |
| `code.narrative` | 4/5 | `index.ts:1` gives a reading order: “policy, evidence, records, storage, work, observations, feedback, coordination.” Exports follow it to the final engine. Module headers explain each step. Some earlier modules already rely on later coordination types, e.g. `claims.ts:2` imports `Submissions`, and `read.ts:3` imports its context, so the introduction is not perfectly linear. |
| `code.essential` | 3/5 | Most helpers have a clear harness or internal role; no unrelated subsystem was found. Idempotent lookup/authentication/record/commit scaffolding recurs in `claims.ts:7–11,15–19`, `judges.ts:7–13`, and `submit.ts:38–44,59–63`. Canonical hashing/signing are reused instead of reimplemented. The repeated workflow is a modest essentiality gap, not a functional defect. |
| `code.focus` | 4/5 | Each source file has one-job header. Engine delegates submit, claims, judgments, read, and signals (`engine.ts:13–23`), but its `series` method (`engine.ts:21`) embeds record aggregation/projection that belongs with series/read logic. Largest module is `submit.ts`, 66 physical lines, devoted to submission/preview/observation; extremely dense long statements reduce readability despite the focused concept. |
| `code.fidelity` | 5/5 | Entry exports map directly to goal, graph/resolution, inputs, measurement, records, stores, claims, submit, read, series, signals, judges, engine (`index.ts:2–14`). Memory and Git reside together in `stores.ts`, a valid store-concept module. No production module outside those concepts was found. |

The finite review demonstrates the tested semantic corrections; it does not certify all remaining signal, statistical, ownership, concurrency, or package behaviors.
