# Independent evaluation plan

Written from the iteration-2 bundle and acceptance cases before reading frozen source or builder reports.

Run the unchanged stable evaluator and every iteration-1 independent probe on the frozen build and frozen original, preserving IDs and recording exact commands and plain result arrays. Re-run every non-pass before judging it against the contract. Compare only matching IDs. Review implementation quality separately from functional results; no pinned judge is run. Keep frozen inputs, suites, and engine immutable.

- C01: p-limit-validate/validate: Concurrency must be a positive integer or Infinity; invalid values throw TypeError.
- C02: p-limit-arguments/arguments: limit forwards arguments and adopts synchronous or asynchronous results.
- C03: p-limit-bound/bound: At most concurrency tasks run simultaneously; queued tasks all eventually run.
- C04: p-limit-failure/failure: A synchronous throw rejects its task while subsequent queued work still runs.
- C05: p-limit-counts/counts: Counts expose active and queued work and return to zero after completion.
- C06: p-limit-resize/resize: Raising concurrency starts waiting work without cancelling running work; invalid assignment throws.
- C07: p-limit-map/map: map preserves iterable order and supplies value and sequential index; empty input returns [].
- C08: p-limit-clear/clear: With rejectOnClear true queued promises reject with AbortError, running work completes.
- C09: p-limit-wrapper/wrapper: limitFunction forwards arguments and enforces its own concurrency.
- C10: p-limit-clear/clear: Default clearQueue discards queued work while leaving running work to complete.

Scope requirements:
- p-limit-validate: Concurrency must be a positive integer or Infinity; invalid values throw TypeError.
- p-limit-arguments: limit forwards arguments and adopts synchronous or asynchronous results.
- p-limit-bound: At most concurrency tasks run simultaneously; queued tasks all eventually run.
- p-limit-failure: A synchronous throw rejects its task while subsequent queued work still runs.
- p-limit-counts: Counts expose active and queued work and return to zero after completion.
- p-limit-resize: Raising concurrency starts waiting work without cancelling running work; invalid assignment throws.
- p-limit-map: map preserves iterable order and supplies value and sequential index; empty input returns [].
- p-limit-clear: With rejectOnClear true queued promises reject with AbortError, running work completes.
- p-limit-wrapper: limitFunction forwards arguments and enforces its own concurrency.
