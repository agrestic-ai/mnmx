# Builder report

Implemented the requested ESM package with a root default export and named `TimeoutError`. The returned promise exposes `clear()`. Timeout, abort, input settlement, fallback adoption and custom timer cleanup are handled without runtime dependencies.

## Assumptions and ambiguities

- The requirements do not specify precedence between fallback and `message`; fallback is used first when supplied.
- An already-aborted signal takes precedence over input settlement. Validation runs before signal handling. Infinity disables the timer while retaining signal cancellation.
- `clear()` disables the timeout, but leaves input settlement and abort handling active. A timeout claims settlement before adopting an asynchronous fallback, so later input settlement cannot replace it.
- The default timeout message is descriptive; its exact text was not specified. Throwing cancel functions and hostile thenables are outside the stated scope.

## Validation

Ran `npm test` using Node's built-in test runner: 7 tests passed. Tests cover input outcomes and cleanup, timeout messages, silent timeout, fallback outcomes and races, invalid durations, clear, abort and already-aborted precedence, cancellation, custom timers and Infinity. Real timer cases use short deadlines only to confirm eventual behavior, without tight elapsed-time assertions.

## Limitations

This is the specified compatibility slice, not a claim of complete upstream equivalence. Integer timer overflow, hostile thenables, cleanup functions throwing, exact stack traces, and TypeScript declarations are excluded by the supplied scope.
