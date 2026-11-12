# Builder report

## Assumptions

- `drain()` returns a lazy synchronous iterator. Each value is removed only when the iterator yields it, so closing a partially consumed iterator leaves later entries in the queue.
- `clear()` is immediate and resets queue contents; the documented scope excludes behavior under concurrent mutation during a normal iterator.
- A compacting array is sufficient because linked-list internals and complexity requirements are explicitly excluded.

## Ambiguities

- The goals do not define behavior when a queue is mutated while an ordinary iterator is in progress. This implementation's iterator follows the backing array's live length, which may reflect later appends. Such behavior is outside the stated scope.
- No named exports, constructor arguments, or validation rules are specified, so only the documented default-exported class and methods are provided.

## Validation

- Ran `npm test` with Node v26.13.0 and Node's built-in test runner: 9 passed, 0 failed. The tests cover all nine behavioral acceptance entries, including value identity and partially consumed drain behavior.

## Limitations

- No benchmark or performance guarantee is provided. The queue uses a head-indexed array and compacts when fully emptied.
- The package declares Node >=22 as required; execution in this environment was performed with the available Node runtime, whose exact version is recorded in the validation output when tests are run.
