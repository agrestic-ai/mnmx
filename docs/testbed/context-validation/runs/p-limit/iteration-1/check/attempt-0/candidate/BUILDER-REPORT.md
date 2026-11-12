# Builder report

Implemented the specified ESM limiter in `index.js`, with no runtime dependencies or build step. The implementation validates concurrency, schedules queued tasks under a shared limit, maintains counts, supports resizing and mapping, rejects cleared queued tasks when requested, and exposes independent `limitFunction` wrappers.

## Assumptions and ambiguities

- A task occupies a slot as soon as it is admitted; the task function itself is invoked in a microtask. A reduction in concurrency takes effect for subsequent admissions and does not interrupt already admitted tasks.
- The scope does not specify the precise AbortError message or error class; cleared tasks receive a standard `DOMException` named `AbortError`.
- Default clearing drops queued tasks and leaves their promises pending, consistent with the stated exclusion; the excluded behavior is not a tested compatibility obligation.
- `rejectOnClear` is enabled by the boolean `true`. The scope specifies no validation or coercion rules for other values.

## Validation

`npm test` passed all 7 behavioral tests on Node v26.13.0. Tests cover valid and invalid concurrency, argument and result forwarding, concurrency and counts, synchronous and asynchronous errors, increasing and decreasing limits, iterable mapping and ordering, clearing queued tasks, and independent wrappers. Node >=22 is declared; Node 22 itself was not available for a separate run.

## Limitations

Async-context propagation, array-like map input, iterator-throw behavior, and TypeScript declarations are outside the supplied scope. No upstream equivalence beyond the supplied contracts is claimed.
