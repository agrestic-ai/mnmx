# Builder report

Implemented the specified ESM package with no runtime dependencies or build step. The timeout, input, and abort outcomes share settlement and cleanup handling; losing input rejections remain observed.

## Assumptions and ambiguities

- The specification does not define precedence when both fallback and message are supplied; fallback takes precedence. Cancellation is invoked for all timeout outcomes, including fallback and silent timeout.
- Infinity disables the timer but still honors abort signals. `clear()` disables the timer without disabling signal handling or input settlement.
- Invalid milliseconds produce a rejected promise with `clear()`; default timeout message wording is not specified.
- Behavior outside the stated scope, including hostile thenables, cleanup functions throwing, exact stack traces, timer overflow, and TypeScript declarations, is not claimed.

## Validation

Ran `npm test`: seven Node test cases passed. They cover input resolution and rejection, timer cleanup, timeout and messages, fallback success and failure, cancellation, validation, clear, abort and Infinity. A standalone Node process using strict unhandled-rejection handling verifies that a later rejected input is observed after an already-aborted signal wins; a real-timer test also checks late rejection after timeout.
