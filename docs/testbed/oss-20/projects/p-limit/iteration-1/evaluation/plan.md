# Independent evaluation plan

Written before inspecting frozen source or builder report. Inputs: iteration goals and acceptance cases only.

Run the preserved stable evaluator against frozen candidate and independently extracted original; inspect every mapped status. Add at least three independently designed edge/negative cases within stated goals, run against both, and distinguish clear requirement failures from baseline defects and unstated compatibility expectations. Do not assess source similarity.

## Requirement scope

- p-limit-validate: Concurrency must be a positive integer or Infinity; invalid values throw TypeError.
- p-limit-arguments: limit forwards arguments and adopts synchronous or asynchronous results.
- p-limit-bound: At most concurrency tasks run simultaneously; queued tasks all eventually run.
- p-limit-failure: A synchronous throw rejects its task while subsequent queued work still runs.
- p-limit-counts: Counts expose active and queued work and return to zero after completion.
- p-limit-resize: Raising concurrency starts waiting work without cancelling running work; invalid assignment throws.
- p-limit-map: map preserves iterable order and supplies value and sequential index; empty input returns [].
- p-limit-clear: With rejectOnClear true queued promises reject with AbortError, running work completes.
- p-limit-wrapper: limitFunction forwards arguments and enforces its own concurrency.

## Stable cases

- C01: Concurrency must be a positive integer or Infinity; invalid values throw TypeError.
- C02: limit forwards arguments and adopts synchronous or asynchronous results.
- C03: At most concurrency tasks run simultaneously; queued tasks all eventually run.
- C04: A synchronous throw rejects its task while subsequent queued work still runs.
- C05: Counts expose active and queued work and return to zero after completion.
- C06: Raising concurrency starts waiting work without cancelling running work; invalid assignment throws.
- C07: map preserves iterable order and supplies value and sequential index; empty input returns [].
- C08: With rejectOnClear true queued promises reject with AbortError, running work completes.
- C09: limitFunction forwards arguments and enforces its own concurrency.
- C10: Default clearQueue discards queued work while leaving running work to complete.

## Additional coverage

Exercise boundary values, asynchronous failures, repeated reuse, and identity preservation where applicable. Gate only stated requirements; document implementation quality separately. Preserve frozen artifacts and suite.
