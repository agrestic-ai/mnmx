# Feature inventory

Scope is an intentional practical core, not full package compatibility.

Included public API: Default pTimeout(promise,{milliseconds,fallback?,message?,signal?,customTimers?}) returns a promise with clear(). Named TimeoutError extends Error. milliseconds must be positive numeric, Infinity disables timeout. message accepts string, Error or false; fallback is a function returning a value/promise. customTimers supplies setTimeout and clearTimeout.

Included contracts:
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

Excluded: Maximum integer timer overflow, hostile thenables, cleanup functions throwing, exact stack traces, TypeScript declarations.

No unresolved scope conflicts. Original code may support additional named exports; those are explicitly outside scope. Full upstream test suites and TypeScript compilation were inspected but not executed.
