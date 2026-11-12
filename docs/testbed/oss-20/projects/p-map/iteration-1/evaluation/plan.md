# Independent evaluation plan

Written before inspecting frozen source or builder report. Inputs: iteration goals and acceptance cases only.

Run the preserved stable evaluator against frozen candidate and independently extracted original; inspect every mapped status. Add at least three independently designed edge/negative cases within stated goals, run against both, and distinguish clear requirement failures from baseline defects and unstated compatibility expectations. Do not assess source similarity.

## Requirement scope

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

## Stable cases

- C01: Results preserve input order despite differing completion times and mapper receives indices.
- C02: Empty iterable resolves to an empty array.
- C03: Input promise values are awaited before mapping.
- C04: concurrency bounds simultaneous mapper invocations.
- C05: Async iterable sources are accepted.
- C06: pMapSkip removes only skipped positions while keeping other result order.
- C07: By default mapper rejection rejects the returned promise with the original error.
- C08: stopOnError false runs all items and rejects AggregateError containing failures in input order.
- C09: Invalid concurrency and non-function mapper reject TypeError.
- C10: Already aborted signals reject with the signal reason and do not invoke mapper.
- C11: Signal aborted during a mapping rejects with its exact reason.

## Additional coverage

Exercise boundary values, asynchronous failures, repeated reuse, and identity preservation where applicable. Gate only stated requirements; document implementation quality separately. Preserve frozen artifacts and suite.
