# Evidence map and scope

Official pinned source: [TodoMVC application specification](https://raw.githubusercontent.com/tastejs/todomvc/ff43b02e59dfa604386bb382034b2cd07c2bcd8a/app-spec.md). Commit and license read evidence is recorded in provenance.json. This is a source-inspired product specification, not upstream compatibility. The upstream executable baseline is **not comparable** to the new API and was not run.

| Entry | Upstream intent read | Benchmark contract / evidence |
| --- | --- | --- |
| add | New todo: whitespace handling and append | Added stable string IDs and duplicate-title semantics; both suites inspect model |
| edit | Editing: save, cancel, blank removal | Added explicit controller session API; both suites exercise transitions |
| completion | Mark all and item completion | Controller counts and allCompleted shape added; both suites combine bulk/filter |
| filter | Routing/filter updates | URL routing excluded; controller filter and persistence required |
| delete | Remove interaction and clear completed | Missing-ID no-op and edit cancellation specified by benchmark |
| persist | Local storage; transient editing excluded | Exact storage key/schema and synchronous adapter are adaptations |
| undo | None | New one-level committed mutation history; both suites test combined transitions |
| snapshot | None | New immutable observation contract; both suites mutate snapshots |
| recovery | None | New invalid data policy; both suites use malformed and invalid shapes |
| ui | Input/edit/counter/empty/clear/filter interactions | New accessibility labels, text safety, focus and responsive requirements; static probe only verifies HTML/module delivery |

Upstream intent summary: a task list supports creation, completion, editing, deletion, filters and reload continuity. The benchmark adopts those user journeys but defines its own interface and failure semantics. No statement here asserts observed execution of upstream code.

Feature inventory is the ten goal acceptance entries. Every entry maps to one visible and one heldout case. Cases labeled ui are intentionally a **static delivery check**, not browser functional validation. Browser evaluator must independently exercise the full README UI workflow, inspect source/controller integration, keyboard focus, escaped titles, empty/filter states and desktop/mobile rendering; report that judgment separately from model checks. Passing 20 automated cases cannot establish a working browser application.

Freeze both suites before any reconstruction. Heldout code and this source map are evaluator-only. The builder receives bundle/ and the disclosed visible suite (with shared.mjs and visible-cases.json); it must not receive heldout fixtures, source evidence or outcomes. No tests run against or modify candidate files; storage is an in-memory adapter. Candidate import remains arbitrary code and should execute under the surrounding replay sandbox.
