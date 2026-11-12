# Independent evaluation plan

Written before inspecting frozen source or builder report. Inputs: iteration goals and acceptance cases only.

Run the preserved stable evaluator against frozen candidate and independently extracted original; inspect every mapped status. Add at least three independently designed edge/negative cases within stated goals, run against both, and distinguish clear requirement failures from baseline defects and unstated compatibility expectations. Do not assess source similarity.

## Requirement scope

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

## Stable cases

- C01: Input fulfillment before timeout returns its value.
- C02: Input rejection before timeout retains the original error.
- C03: An unsettled promise rejects TimeoutError after the deadline.
- C04: String messages customize TimeoutError; Error messages reject with that same Error.
- C05: message false resolves undefined on timeout.
- C06: A timeout adopts fallback return value or rejection.
- C07: Zero, negative, NaN or string milliseconds reject TypeError.
- C08: clear disables the timeout while allowing later input settlement.
- C09: Aborting rejects with signal reason; already aborted signals take precedence.
- C10: Timing out calls an input cancel method.
- C11: Infinity disables the timer and adopts the input.
- C12: Custom timer adapters are cleared after input fulfillment.

## Additional coverage

Exercise boundary values, asynchronous failures, repeated reuse, and identity preservation where applicable. Gate only stated requirements; document implementation quality separately. Preserve frozen artifacts and suite.
