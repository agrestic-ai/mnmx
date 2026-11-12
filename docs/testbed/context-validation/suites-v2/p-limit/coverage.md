# p-limit version 2 coverage

Version 2 retains all 16 registered cases and adds 3 supplemental cases. The frozen reconstruction passed 19/19 cases. The pinned original at `a8a6fbec4e0e866d6d779b10889bb4f5567e70eb` passed 19/19 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Execution commands](baseline-commands.log) · [Review evidence](../../runs/p-limit/iteration-1/review/report.md)

## Registered coverage

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `validate` — Concurrency must be a positive integer or Infinity; invalid values throw TypeError. | C01 | — | — |
| `arguments` — limit forwards arguments and adopts synchronous or asynchronous results. | C02 | E01 | — |
| `bound` — At most concurrency tasks run simultaneously; queued tasks all eventually run. | C03 | — | — |
| `failure` — A synchronous throw rejects its task while subsequent queued work still runs. | C04 | E02 | — |
| `counts` — Counts expose active and queued work and return to zero after completion. | C05 | — | — |
| `resize` — Raising concurrency starts waiting work without cancelling running work; invalid assignment throws. | C06 | E03 | p-limit-B01 |
| `map` — map preserves iterable order and supplies value and sequential index; empty input returns []. | C07 | — | — |
| `clear` — With rejectOnClear true queued promises reject with AbortError, running work completes. | C08, C10 | — | p-limit-B02 |
| `wrapper` — limitFunction forwards arguments and enforces its own concurrency. | C09 | — | p-limit-B03 |

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| p-limit-R01 | `map` | A Set mapper preserves order and identity despite reverse completion and shares limiter capacity with direct work. | pass | pass |
| p-limit-R02 | `resize` | An invalid resize preserves the configured bound and queued task, which later runs after the active task rejects. | pass | pass |
| p-limit-R03 | `clear` | Clearing twice during active work leaves it alone and the limiter serves newly submitted work. | pass | pass |

## Coverage boundaries

Async-context propagation, array-like map inputs, source iterator failures, TypeScript declarations, and whether promises dropped under default clear stay unresolved. The historical C10 verifies that default clear removes work without invoking it. Clear on a function returned by limitFunction is outside the listed wrapper surface.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
