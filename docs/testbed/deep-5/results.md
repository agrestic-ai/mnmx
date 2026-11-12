# Five-project deeper cohort results

Five final artifacts pass the scoped visible, held-out, and Sol evaluation. Two independently found implementation defects were repaired in one Terra repair each. Seven checked artifacts are preserved. There were zero visible or held-out pass-to-fail regressions.

| Project | Preserved attempts | Visible first → final | Heldout first → final | Independent Sol review |
| --- | --- | --- | --- | --- |
| Durable queue | 1 | 10/10 → 10/10 | 10/10 → 10/10 | Pass |
| Incremental builder | 1 | 10/10 → 10/10 | 10/10 → 10/10 | Pass |
| Stateful HTTP service | 2 | 10/10 → 10/10 | 10/10 → 10/10 | UTF-8 chunk corruption found; repaired and verified |
| Parser/formatter | 2 | 10/10 → 10/10 | 10/10 → 10/10 | DEL character in quoted key broke roundtrip; repaired and verified |
| Interactive task app | 1 | 10/10 → 10/10 | 10/10 → 10/10 | Controller and actual Chromium browser workflows passed |

The two product failures were found by independent Sol probes, not the registered visible or heldout cases. Thus this run demonstrates **2/2 reviewed defects repaired**, **0 visible-suite repair opportunities**, and **0 heldout recoveries or regressions**. It does not demonstrate that green registered checks alone establish correctness. The heldout suite was never exposed to the live builders/reviewers and ran only after all live phases ended, against every checked initial and repaired artifact.

The service repair preserves UTF-8 bytes until complete decoding. Sol independently verified multi-byte boundaries in POST, PUT, idempotent replay and persistence. The parser repair escapes DEL in quoted keys; Sol verified control characters, nested keys, Unicode, quoting and roundtrip/format stability. The app browser review exercised add/focus, Enter/blur editing, Escape cancellation, filters, reload, undo, bulk completion, clearing/deletion, keyboard navigation and narrow layout. Screenshots and executable review probes are retained in the attempt's review directory.

## Harness failures, preserved rather than hidden

- The original service checks ran inside a sandbox that denied local listening (`listen EPERM`). Those records remain untouched. Both frozen service artifacts were rechecked with loopback access, using matching artifact, requirement, engine and probe hashes and equivalent case/command configuration. Those are the visible results shown above; no environment failure is counted as a product defect or repair.
- Two repaired-artifact reviews emitted `accept` instead of the protocol's `pass`. The drivers stopped with errors. The same reviewer appended explicit schema-only corrections outside each preserved run. Final reporting validates the corrected identity, findings and evidence, and includes the completed frozen checks omitted from the raw driver's completed-attempt list. Raw driver status is still `error`, not retroactively rewritten as a clean loop completion.
- Native browser tooling was unavailable/hung. The interrupted attempt is documented. The final app review used an installed temporary Chromium browser with executed probes; its local server/browser processes were stopped afterward.

These operational failures expose a concrete next harness improvement: distinguish infrastructure errors from behavioral failures before repair scheduling, and provide/validate the exact response schema before sealing an agent response. The current audit trail makes the errors recoverable, but this was not a completely unattended run.

## Scope and evidence

These are scoped functional adaptations of open-source project categories, not five full upstream recreations. They cover more stateful failure modes than the original utility cohort, but all initial registered suites still passed once the service environment was corrected. The independent reviewers supplied the discriminating evidence. Shared-filesystem isolation is instructional; model dispatch is evidenced by actual tool dispatch and the journal, not cryptographic model identity.

Goals and both case sets were frozen before initial dispatch and stayed unchanged. All original 20-project artifacts are retained. Repository verification: 190 tests passed; typechecking and whitespace checks passed.

- [Interpreted per-attempt report](series-1/analysis.md) and [all results/transitions](series-1/analysis.json)
- [Raw driver report](series-1/results.md) and [raw summaries](series-1/summary.json)
- [Frozen cohort inputs](series-1/cohort.json), [sealed histories](series-1/seals.json), and [live dispatch journal](series-1/dispatch-journal.json)
- [Task app browser evidence](series-1/task-app/run/attempt-0/review/report.md)
- [Protocol and reproduction instructions](README.md)

- [Independent final audit](final-audit.md): archive/measurement bindings, fixed goals, sealed histories, 14 live handoffs and all 20 original project manifests verified.
