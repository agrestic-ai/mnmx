# p-timeout scope and execution

Pinned revision `4a2445f4e9b7cc5b1902cbc54ef55e210acafd45` passed 18/18 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 12, 3, 3 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-2 byte for byte. The independent suite comes from iteration-2. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 11 acceptance entries have executed coverage.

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

C12 exercises custom timer cleanup on input fulfillment. B01 drives an injected deadline callback, B02 observes timer calls with Infinity, and B03 checks custom timer cleanup when the abort reason is null.

## Coverage boundaries

Maximum integer timer overflow, hostile thenables, cleanup functions throwing, exact stack traces, and TypeScript declarations.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
