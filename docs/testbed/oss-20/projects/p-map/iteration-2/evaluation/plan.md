# Independent evaluation plan

Written from the iteration-2 bundle and acceptance cases before reading frozen source or builder reports.

Run the unchanged stable evaluator and every iteration-1 independent probe on the frozen build and frozen original, preserving IDs and recording exact commands and plain result arrays. Re-run every non-pass before judging it against the contract. Compare only matching IDs. Review implementation quality separately from functional results; no pinned judge is run. Keep frozen inputs, suites, and engine immutable.

- C01: p-map-order/order: Results preserve input order despite differing completion times and mapper receives indices.
- C02: p-map-empty/empty: Empty iterable resolves to an empty array.
- C03: p-map-promises/promises: Input promise values are awaited before mapping.
- C04: p-map-bound/bound: concurrency bounds simultaneous mapper invocations.
- C05: p-map-async-source/async-source: Async iterable sources are accepted.
- C06: p-map-skip/skip: pMapSkip removes only skipped positions while keeping other result order.
- C07: p-map-reject/reject: By default mapper rejection rejects the returned promise with the original error.
- C08: p-map-aggregate/aggregate: stopOnError false runs all items and rejects AggregateError containing failures in input order.
- C09: p-map-validate/validate: Invalid concurrency and non-function mapper reject TypeError.
- C10: p-map-abort/abort: Already aborted signals reject with the signal reason and do not invoke mapper.
- C11: p-map-abort/abort: Signal aborted during a mapping rejects with its exact reason.

Scope requirements:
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
