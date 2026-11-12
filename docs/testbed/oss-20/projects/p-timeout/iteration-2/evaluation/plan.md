# Independent evaluation plan

Written from the iteration-2 bundle and acceptance cases before reading frozen source or builder reports.

Run the unchanged stable evaluator and every iteration-1 independent probe on the frozen build and frozen original, preserving IDs and recording exact commands and plain result arrays. Re-run every non-pass before judging it against the contract. Compare only matching IDs. Review implementation quality separately from functional results; no pinned judge is run. Keep frozen inputs, suites, and engine immutable.

- C01: p-timeout-resolve/resolve: Input fulfillment before timeout returns its value.
- C02: p-timeout-reject/reject: Input rejection before timeout retains the original error.
- C03: p-timeout-timeout/timeout: An unsettled promise rejects TimeoutError after the deadline.
- C04: p-timeout-message/message: String messages customize TimeoutError; Error messages reject with that same Error.
- C05: p-timeout-silent/silent: message false resolves undefined on timeout.
- C06: p-timeout-fallback/fallback: A timeout adopts fallback return value or rejection.
- C07: p-timeout-validate/validate: Zero, negative, NaN or string milliseconds reject TypeError.
- C08: p-timeout-clear/clear: clear disables the timeout while allowing later input settlement.
- C09: p-timeout-abort/abort: Aborting rejects with signal reason; already aborted signals take precedence.
- C10: p-timeout-cancel/cancel: Timing out calls an input cancel method.
- C11: p-timeout-infinity/infinity: Infinity disables the timer and adopts the input.
- C12: p-timeout-clear/clear: Custom timer adapters are cleared after input fulfillment.

Scope requirements:
- p-timeout-resolve: Input fulfillment before timeout returns its value.
- p-timeout-reject: Input rejection before timeout retains the original error.
- p-timeout-timeout: An unsettled promise rejects TimeoutError after the deadline.
- p-timeout-message: String messages customize TimeoutError; Error messages reject with that same Error.
- p-timeout-silent: message false resolves undefined on timeout.
- p-timeout-fallback: A timeout adopts fallback return value or rejection.
- p-timeout-validate: Zero, negative, NaN or string milliseconds reject TypeError.
- p-timeout-clear: clear disables the timeout while allowing later input settlement.
- p-timeout-abort: Aborting rejects with signal reason; already aborted signals take precedence.
- p-timeout-cancel: Timing out calls an input cancel method.
- p-timeout-infinity: Infinity disables the timer and adopts the input.
