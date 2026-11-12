# Redis, ripgrep and Excalidraw: results

The larger cohort exposed meaningful compatibility failures. Nine artifacts were preserved across live Terra builds and fresh Sol reviews. Goals and registered cases stayed fixed. Repairs improved behavior with **zero registered visible or held-out regressions**, but **no project reached a clean combined harness acceptance** within the two-repair cap.

| Project | Visible first → final | Held-out first → final | Final Sol review | Outcome |
| --- | --- | --- | --- | --- |
| Redis 7.2.6 slice | 19/19 → 19/19 | 18/18 → 18/18 | Fail | Transaction and range-index defects repaired; large valid expiry values still rejected |
| ripgrep 14.1.1 slice | 18/18 → 18/18 | 18/18 → 18/18 | Fail | Unicode, context and ignore-rule defects repaired; some valid character-class forms still incompatible |
| Excalidraw 0.18.0 slice | 10/12 → 11/12 | 10/12 → 12/12 | Pass | Text creation/editing repaired; one fixed visible test retains an invalid click-coordinate assumption |

Counts are grouped behavioral cases, not completeness percentages. The held-out suite ran on all nine frozen artifacts only after every live build/repair/review ended. It was not supplied as repair feedback. All three final artifacts passed the registered held-out suite; that did not override the independent reviewer failures.

## What repaired, and what remains

**Redis:** Sol found repeated WATCH erasing an existing conflict and UNWATCH executing immediately inside MULTI. The first repair fixed both. The next review found LRANGE accepting invalid/noncanonical and out-of-int64 indices; the second repair fixed that. The final review executed 76 differential checks and found valid `9007199254740992` millisecond values rejected by PEXPIRE and SET PX because of a safe-integer cap. That remains a failure; no third repair was attempted.

**ripgrep:** The first repair addressed Unicode classes and word boundaries, cross-file context separation, context combined with `-o`, and directory-only/rooted ignore rules. The second addressed further Unicode boundaries, complemented classes and class syntax. The final 34-probe differential review still found valid forms such as `[]a]`, nested classes, intersections and subtractions behaving incorrectly. Those remain failures rather than new exclusions.

**Excalidraw:** The initial editor lost Unicode/multiline text. A browser-tested repair fixed creation and stable-ID editing, and generalized to two previously failing held-out workflows. Independent browser reviews passed text, history, view, scene import/export and geometry-aware duplicate/deletion behavior. The fixed `v-duplicate-delete` test clicks a coordinate based on the original's duplicate offset, which the goals never require. Exact-border deletion works. The test and its failed measurements were preserved and explicitly classified as an evaluator assumption. An additional unchanged-artifact continuation occurred because that fixed failure still triggered the bounded driver; it is **not** counted as a code repair or silently converted to an engine pass.

There were **five code-repair attempts** and **one evaluator-driven unchanged continuation**. Project-level clean acceptance was 0/3; one project recovered to a passing independent review and a fully passing held-out suite. Registered case transitions show one visible and two held-out case recoveries in Excalidraw, and no pass-to-nonpass regressions in any project. Fresh differential reviews discovered failures absent from the fixed suites.

## Original compatibility evidence

- Redis: source release/hash/license retained; 19 visible and 18 held-out baseline cases passed. Five unchanged upstream Tcl test bodies execute against **each candidate's TCP server**, plus real redis-cli interoperability. A disclosed support-only patch removes unrelated setup commands; a monitored original run verifies the scoped command set. This is not the entire Redis suite.
- ripgrep: the original release passed all **298 upstream integration tests**. Original and reconstruction share 18 visible and 18 held-out real-argv scenarios. Candidate checks are adapted behavioral cases, not a claim that all 298 Rust tests ran against the reconstruction.
- Excalidraw: pinned npm/source release, production build, actual browser baseline with 12 visible and 12 held-out cases, compatible scene files and SVG downloads. Six upstream math tests passed; upstream UI tests were inspected/adapted rather than claimed as a full direct execution.

These are bounded public-interface compatibility slices, not full implementations of the three upstream projects. General libraries were allowed; embedding/wrapping the target implementation was prohibited. Filesystem isolation is instructional, and live model provenance comes from actual coordinator dispatches and the journal, not cryptographic model signatures.

## Harness fixes and operational results

Before building, environment preflight, explicit infrastructure classification, exact response schemas, validated atomic submission, immutable submitted artifacts, and append-only response correction were implemented and tested. This run had **zero harness infrastructure stops and zero response-schema corrections**. The original Excalidraw reference server required a restart before its first differential review; the source/build stayed unchanged. The remaining coordinate-test error demonstrates that a passing original baseline is necessary but does not prove a test accepts every design permitted by the goals.

Repository checks: **194 tests passed**, typechecking passed, and whitespace checks passed. Historical evidence remains intact.

## Evidence

- [Full registered-case results and transitions](series-1/summary.json) and [raw report](series-1/results.md)
- [Every independent review and remaining finding](series-1/review-history.json)
- [Excalidraw case adjudication](series-1/case-adjudications.json), with raw measurements preserved
- [Fixed inputs and source pins](series-1/cohort.json), [sealed histories](series-1/seals.json), [18 live handoffs](series-1/dispatch-journal.json)
- [Protocol, upstream-test distinctions, and reproduction](README.md)

- [Independent final audit](final-audit.md): nine artifacts, 18 signed measurements/archives and live handoffs verified; original 20-project and deep-5 histories intact.
