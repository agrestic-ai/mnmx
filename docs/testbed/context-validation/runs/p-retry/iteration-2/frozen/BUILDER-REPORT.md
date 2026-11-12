# Builder report

Implemented the supplied Node ESM retry slice in `index.js` with no runtime dependencies or build step. `npm test` runs the behavioral suite with Node's built-in test runner.

## Assumptions and ambiguities

- `retriesLeft` counts additional calls remaining at the time of a failure; `retriesConsumed` is the number of retries already made. `retryDelay` is the capped exponential delay before the next retry and is zero after the final allowed attempt. The supplied goals require these fields but do not define their precise values in every terminal case.
- `onFailedAttempt` runs for ordinary failures, including terminal TypeErrors and exhausted retries; `shouldRetry` is called only when another retry is otherwise possible. An `AbortError` is unwrapped immediately. Hook rejections propagate.
- Signal cancellation is checked before attempts and after hooks, and interrupts a pending delay. The goals explicitly require pre-aborted signals but do not specify cancellation of an input already running; the input itself is not interrupted.
- All TypeErrors are treated as non-retriable, as network TypeError detection is expressly excluded. Options other than retries are assumed to be valid inputs; their validation is outside the stated slice.

## Validation

`npm test` passed all 10 behavioral tests. They cover result and error identity, attempts and exhaustion, zero and infinite retries, over 1,024 zero-delay failures, asynchronous hooks and policy, TypeError and AbortError stops, already-aborted and delayed cancellation, retries validation and defaults, backoff timing and caps, and preservation of wrapper receiver and arguments.

## Limitations

This is the scoped compatibility slice, not the complete upstream package. Explicitly excluded features, TypeScript declarations, exotic thrown values and exact stack traces are not implemented. Very large finite timer values inherit Node's timer limits.
