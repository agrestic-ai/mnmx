# p-timeout version 2 coverage

Version 2 retains all 18 registered cases and adds 3 supplemental cases. The frozen reconstruction passed 20/21 cases. The pinned original at `4a2445f4e9b7cc5b1902cbc54ef55e210acafd45` passed 21/21 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Execution commands](baseline-commands.log) · [Review evidence](../../runs/p-timeout/iteration-1/review/report.md)

## Registered coverage

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `resolve` — Input fulfillment before timeout returns its value. | C01 | — | — |
| `reject` — Input rejection before timeout retains the original error. | C02 | — | — |
| `timeout` — An unsettled promise rejects TimeoutError after the deadline. | C03 | — | p-timeout-B01 |
| `message` — String messages customize TimeoutError; Error messages reject with that same Error. | C04 | — | — |
| `silent` — message false resolves undefined on timeout. | C05 | — | — |
| `fallback` — A timeout adopts fallback return value or rejection. | C06 | E01 | — |
| `validate` — Zero, negative, NaN or string milliseconds reject TypeError. | C07 | — | — |
| `clear` — clear disables the timeout while allowing later input settlement. | C08, C12 | E02 | — |
| `abort` — Aborting rejects with signal reason; already aborted signals take precedence. | C09 | — | p-timeout-B03 |
| `cancel` — Timing out calls an input cancel method. | C10 | — | — |
| `infinity` — Infinity disables the timer and adopts the input. | C11 | E03 | p-timeout-B02 |

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| p-timeout-R01 | `cancel` | A custom timer expires, adopts asynchronous fallback by identity and cancels the input once. | pass | pass |
| p-timeout-R02 | `abort` | Already-aborted signal wins over an already-rejected native input without emitting an unhandled rejection. | fail | pass |
| p-timeout-R03 | `infinity` | Infinity schedules no timer but preserves the abort reason if the pending input later loses to abort. | pass | pass |

## Coverage boundaries

Maximum integer timer overflow, hostile thenables, cleanup functions throwing, exact stack traces, and TypeScript declarations.

The [review](../../runs/p-timeout/iteration-1/review/report.md) records diagnostic behavior where the requirements leave semantics open.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
