# Builder report

Implemented the scoped Node.js ESM `pMap` package with no runtime dependencies or build step. The package exports `pMap` as default and `pMapSkip` as a named sentinel.

## Assumptions and ambiguities

- Concurrency limits outstanding input/mapping operations, including time spent awaiting an input promise; this also bounds simultaneous mapper calls.
- In addition to the explicitly required pre-aborted case, a later abort rejects with the signal reason. Already running user functions cannot be cancelled by this package.
- An iterator that throws or rejects terminates the operation because it cannot reliably be resumed. Mapper and input value failures are aggregated when `stopOnError` is false.
- Iterator cleanup and exotic concurrent iterator races are not specified by the supplied scope. The implementation serializes iterator advancement.
- Error aggregation preserves input order, including rejected input promises. This is consistent with the specified failure ordering.

## Validation

Ran `npm test` using Node's built-in test runner: 8 tests passed. Tests exercise bounded overlap and ordering, indices, empty and async inputs, promises, skips, original rejection identity, ordered aggregation, invalid arguments, pre-abort and active abort.

## Limitations

The explicitly excluded streaming/backpressure API, additional variants and sentinels, TypeScript declarations, and exotic async iterator races are not implemented. The implementation does not attempt to cancel running mapper functions or invoke an iterator's `return()` on early termination.
