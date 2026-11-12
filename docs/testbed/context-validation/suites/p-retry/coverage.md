# p-retry scope and execution

Pinned revision `ac3c4cdb7f015e1f71825e4274e2323a49b615eb` passed 21/21 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 12, 5, 4 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-3 byte for byte. The independent suite comes from iteration-3. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 11 acceptance entries have executed coverage.

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `success` — The first successful result returns unchanged and attempts start at 1. | C01 | — | — |
| `retry` — retries N permits N additional calls; attempts are numbered consecutively. | C02, C12 | E04 | — |
| `exhaust` — Exhaustion rejects with the last original error after retries+1 attempts. | C03 | — | p-retry-B03 |
| `zero` — Zero retries executes once and reports failure without retry. | C04 | — | — |
| `abort-error` — Throwing AbortError stops retrying and rejects with its wrapped original Error. | C05 | — | p-retry-B04 |
| `hook` — onFailedAttempt receives failure context and is awaited before the next attempt. | C06 | E01 | p-retry-B01 |
| `policy` — shouldRetry false stops further attempts and retains the original error. | C07 | E02 | — |
| `signal` — Already aborted signal rejects its reason without calling input. | C08 | — | — |
| `validate` — Invalid retries reject TypeError before calling input. | C09 | E03, N01 | — |
| `wrapper` — makeRetriable preserves arguments and receiver for every attempt. | C10 | — | p-retry-B02 |
| `type-error` — Ordinary non-network TypeError is not retried. | C11 | — | — |

The independent suite includes the existing N01 null-default regression alongside its E01–E04 checks. B01 covers all five context fields with a capped delay without inferring the algorithm from elapsed time alone. Stable C12 exercises an actual delay.

## Coverage boundaries

shouldConsumeRetry, maxRetryTime, randomize, unref, network TypeError recognition, exotic thrown values, deep AbortError wrapping, TypeScript declarations, and exact stack traces.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
