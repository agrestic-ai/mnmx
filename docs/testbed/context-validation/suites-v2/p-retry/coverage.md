# p-retry version 2 coverage

Version 2 retains all 21 registered cases and adds 3 supplemental cases. The frozen reconstruction passed 22/24 cases. The pinned original at `ac3c4cdb7f015e1f71825e4274e2323a49b615eb` passed 24/24 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Execution commands](baseline-commands.log) · [Review evidence](../../runs/p-retry/iteration-1/review/report.md)

## Registered coverage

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

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| p-retry-R01 | `hook` | An async failed-attempt hook and an async retry policy sequence before the next attempt, with unlimited-budget context and original identities. | pass | pass |
| p-retry-R02 | `hook` | An ordinary TypeError is terminal but is still reported once to onFailedAttempt with the original error and zero retry delay. | fail | pass |
| p-retry-R05 | `hook` | A zero minimum delay stays zero even after enough immediate retries to overflow the exponential multiplier. | fail | pass |

## Coverage boundaries

shouldConsumeRetry, maxRetryTime, randomize, unref, network TypeError recognition, exotic thrown values, deep AbortError wrapping, TypeScript declarations, and exact stack traces.

The [review](../../runs/p-retry/iteration-1/review/report.md) records diagnostic behavior where the requirements leave semantics open.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
