# p-limit scope and execution

Pinned revision `a8a6fbec4e0e866d6d779b10889bb4f5567e70eb` passed 16/16 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 10, 3, 3 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-2 byte for byte. The independent suite comes from iteration-2. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 9 acceptance entries have executed coverage.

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

B01 covers reducing concurrency through the documented setter and preserving existing active work. B02 waits for work to start before clearing. B03 confirms that wrapper instances maintain independent capacity.

## Coverage boundaries

Async-context propagation, array-like map inputs, source iterator failures, TypeScript declarations, and whether promises dropped under default clear stay unresolved. The historical C10 verifies that default clear removes work without invoking it. Clear on a function returned by limitFunction is outside the listed wrapper surface.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
