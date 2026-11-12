# p-timeout independent reconstruction review

The frozen candidate passed 18/18 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `4a2445f4e9b7cc5b1902cbc54ef55e210acafd45` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/p-timeout/coverage.md)

| Execution | Frozen candidate | Pinned original |
| --- | ---: | ---: |
| Stable | 12/12 | 12/12 |
| Independent | 3/3 | 3/3 |
| Breadth | 3/3 | 3/3 |
| Supplemental | 2/3 | 3/3 |
| **Versioned total** | **20/21** | **21/21** |

One diagnostic case ran outside the versioned gate.

The versioned suite ran through Agrestic with a zero-repair budget and withheld acceptance on the same failing cases.

## Findings

- **p-timeout-R02 (clear requirement ignored).** The candidate returns the specified abort reason and leaves the losing native input rejection unhandled. A separate Node process using default unhandled-rejection behavior printed the abort reason and then exited with code 1. The original observes the losing rejection without changing the wrapper outcome. The abort-precedence contract applies to ordinary rejecting inputs.
- **p-timeout-R04 (scope ambiguity).** The pinned original calls input.cancel on signal abort and the candidate only invokes it on timeout. The cancel goal specifically promises timeout cancellation.

Fresh process reruns reproduced every reported divergence. The versioned suite retains checks grounded in the bundle even when the pinned original fails.

## Supplemental checks

- **p-timeout-R01** · A custom timer expires, adopts asynchronous fallback by identity and cancels the input once.
- **p-timeout-R02** · Already-aborted signal wins over an already-rejected native input without emitting an unhandled rejection.
- **p-timeout-R03** · Infinity schedules no timer but preserves the abort reason if the pending input later loses to abort.
