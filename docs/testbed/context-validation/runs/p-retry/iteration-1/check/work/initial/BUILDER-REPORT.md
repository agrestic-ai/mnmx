# Builder report

Implemented the requested ESM retry API with no runtime dependencies or build step. Input, hook, and policy may be synchronous or asynchronous. A signal is checked before attempts and after awaited hooks, and can interrupt a retry delay.

## Assumptions and ambiguities

- The specification requires the context fields but does not define the delay on a terminal failure. This implementation reports zero when no retries remain; otherwise it reports the upcoming capped exponential delay. `retriesConsumed` counts retries already attempted, so it is zero on the initial failure.
- `onFailedAttempt` runs on every ordinary failure, including exhaustion. `shouldRetry` is called only when a retry remains and after the failure hook. A hook or policy rejection propagates directly.
- A string passed to `AbortError` is represented by a newly created `Error`; an Error argument retains its identity. Ordinary TypeErrors are terminal; network TypeError detection is explicitly excluded.
- The scope does not specify interruption of an input or hook already in progress. Cancellation is observed after awaited hooks and before attempts, and during backoff, but does not race the running input or hook.

## Validation

`npm test` runs Node's built-in test runner. Tests cover success, attempt numbering, exhaustion and zero retries, context and asynchronous hook ordering, policy refusal, wrapped and ordinary errors, pre-aborted signals and interrupted waiting, retry validation and defaults, receiver and argument forwarding, and elapsed capped backoff. All tests passed.

## Limitations

Only the listed options and behaviors are implemented; excluded upstream features and TypeScript declarations are outside the scope. Exact timer precision is subject to the Node event loop.
