# Independent review: p-map attempt 0

Verdict: pass. No reproduced scoped acceptance violation.

## Scope and inspection

Read the entire fixed README (including exclusions) and goals.json before inspecting candidate index.js and package.json. Reviewed synchronous/asynchronous source consumption, promise adoption, worker bounds, index/order tracking, skip filtering, validation, error identity, ordered aggregation and signal handling. Exotic async iterator races and streaming APIs are excluded. Package declares ESM, root index.js exports and Node >=22, with no build step or dependencies.

## Mechanical evidence

Independently ran all 2 registered suite commands from measurement.evidenceIdentity.suiteCommands using a fresh temporary candidate copy recorded in fresh-copy.json. All 14 cases passed. registered-results.json records argv and exit codes; stable.stdout.json and extra.stdout.json retain parsed results; corresponding .log files retain stdout/stderr.

## Additional review probes

edge-probes.mjs contains two additional public behavior probes; both passed. edge-results.json and edge-stderr.log retain results. These probes and direct implementation inspection support review judgment independently of the original mechanical measurement.

## Acceptance reviewed

- p-map-order / order: Results preserve input order despite differing completion times and mapper receives indices.
- p-map-empty / empty: Empty iterable resolves to an empty array.
- p-map-promises / promises: Input promise values are awaited before mapping.
- p-map-bound / bound: concurrency bounds simultaneous mapper invocations.
- p-map-async-source / async-source: Async iterable sources are accepted.
- p-map-skip / skip: pMapSkip removes only skipped positions while keeping other result order.
- p-map-reject / reject: By default mapper rejection rejects the returned promise with the original error.
- p-map-aggregate / aggregate: stopOnError false runs all items and rejects AggregateError containing failures in input order.
- p-map-validate / validate: Invalid concurrency and non-function mapper reject TypeError.
- p-map-abort / abort: Already aborted signals reject with the signal reason and do not invoke mapper.

## Judgment

All fixed acceptance entries reviewed. No actionable findings. Excluded advanced behaviors and unspecified scheduling choices were not treated as failures. Evidence demonstrates the exercised public behavior; it is not a claim of exhaustive upstream compatibility.
