# Builder report

Implemented the scoped Node ESM mapping API with no dependencies. Iterator reads are serialized and mapping is concurrent; input promise resolution occupies a concurrency slot. Errors collected with stopOnError false are ordered by input index. An iterator failure rejects immediately because no continuation contract was specified. An active abort rejects promptly but cannot cancel already running mapper functions.

Validation: `npm test --prefix /var/folders/wr/mkscfq015635wdwr808_7jvh0000gn/T/agrestic-oss-oGqLUn/output` passed 4 tests, 0 failures. Tests cover order, promises, indices, skipping, empty input, async input, concurrency, original and aggregate errors, validation and already-aborted signals.

Streaming/backpressure APIs, exotic iterator races and the other explicitly excluded features are outside this implementation.
