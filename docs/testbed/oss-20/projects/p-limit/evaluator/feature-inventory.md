# Feature inventory

Scope is an intentional practical core, not full package compatibility.

Included public API: Default pLimit(number | {concurrency,rejectOnClear?:boolean}) returns limit(fn,...args). Read activeCount/pendingCount; get/set concurrency; clearQueue(); map(iterable,mapper(value,index)). Named limitFunction(fn,{concurrency,rejectOnClear?}) returns independently limited function.

Included contracts:
- p-limit-validate: Concurrency must be a positive integer or Infinity; invalid values throw TypeError.
- p-limit-arguments: limit forwards arguments and adopts synchronous or asynchronous results.
- p-limit-bound: At most concurrency tasks run simultaneously; queued tasks all eventually run.
- p-limit-failure: A synchronous throw rejects its task while subsequent queued work still runs.
- p-limit-counts: Counts expose active and queued work and return to zero after completion.
- p-limit-resize: Raising concurrency starts waiting work without cancelling running work; invalid assignment throws.
- p-limit-map: map preserves iterable order and supplies value and sequential index; empty input returns [].
- p-limit-clear: With rejectOnClear true queued promises reject with AbortError, running work completes.
- p-limit-wrapper: limitFunction forwards arguments and enforces its own concurrency.

Excluded: Async-context propagation, array-like map inputs, rejection behavior when the source iterator itself throws, TypeScript declarations, default clearQueue promises intentionally remain unresolved.

No unresolved scope conflicts. Original code may support additional named exports; those are explicitly outside scope. Full upstream test suites and TypeScript compilation were inspected but not executed.
