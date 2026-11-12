# Feature inventory

Scope is an intentional practical core, not full package compatibility.

Included public API: Default pMap(iterable,mapper(value,index),options?) -> Promise<Array>. Iterable may be synchronous or asynchronous, values may be promises. options concurrency (positive integer or Infinity; default Infinity), stopOnError (default true), signal. Named pMapSkip sentinel omits a mapped item.

Included contracts:
- p-map-order: Results preserve input order despite differing completion times and mapper receives indices.
- p-map-empty: Empty iterable resolves to an empty array.
- p-map-promises: Input promise values are awaited before mapping.
- p-map-bound: concurrency bounds simultaneous mapper invocations.
- p-map-async-source: Async iterable sources are accepted.
- p-map-skip: pMapSkip removes only skipped positions while keeping other result order.
- p-map-reject: By default mapper rejection rejects the returned promise with the original error.
- p-map-aggregate: stopOnError false runs all items and rejects AggregateError containing failures in input order.
- p-map-validate: Invalid concurrency and non-function mapper reject TypeError.
- p-map-abort: Already aborted signals reject with the signal reason and do not invoke mapper.

Excluded: pMapIterable streaming/backpressure, pMapStop early-stop sentinel, settled and keyed variants, exotic async iterator races, TypeScript declarations.

No unresolved scope conflicts. Original code may support additional named exports; those are explicitly outside scope. Full upstream test suites and TypeScript compilation were inspected but not executed.
