# p-retry independent reconstruction review

The frozen candidate passed 21/21 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `ac3c4cdb7f015e1f71825e4274e2323a49b615eb` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/p-retry/coverage.md)

| Execution | Frozen candidate | Pinned original |
| --- | ---: | ---: |
| Stable | 12/12 | 12/12 |
| Independent | 5/5 | 5/5 |
| Breadth | 4/4 | 4/4 |
| Supplemental | 1/3 | 3/3 |
| **Versioned total** | **22/24** | **24/24** |

The review also ran 2 diagnostic cases outside the versioned gate. Both implementations stopped during the retry delay and rejected with the exact reason in R03.

The versioned suite ran through Agrestic with a zero-repair budget and withheld acceptance on the same failing cases.

## Findings

- **p-retry-R02 (clear requirement ignored).** The candidate rejects the original ordinary TypeError after one attempt and skips onFailedAttempt. The pinned original reports that same error once with zero retry delay. The hook goal requires failed-attempt context and the separate TypeError goal prevents retry. The candidate branches on TypeError before the hook.
- **p-retry-R05 (clear requirement ignored).** The reported retryDelay becomes NaN at attempt 1,025 with a zero minimum and unlimited retries. The exponential multiplier overflows to Infinity before being multiplied by zero. The pinned original reports zero for all 1,026 failures and returns the subsequent success.
- **p-retry-R04 (scope ambiguity).** When abort precedes completion of a pending successful attempt, the pinned original rejects with the signal reason and the candidate returns the late success. The acceptance entry specifies the already-aborted case.

Fresh process reruns reproduced every reported divergence. The versioned suite retains checks grounded in the bundle even when the pinned original fails.

## Supplemental checks

- **p-retry-R01** · An async failed-attempt hook and an async retry policy sequence before the next attempt, with unlimited-budget context and original identities.
- **p-retry-R02** · An ordinary TypeError is terminal but is still reported once to onFailedAttempt with the original error and zero retry delay.
- **p-retry-R05** · A zero minimum delay stays zero even after enough immediate retries to overflow the exponential multiplier.
