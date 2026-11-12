# Scope inventory: mitt

Included and mapped to mitt-core:

- payload: Synchronous ordered payload delivery (mitt-C01).
- wildcard: Typed handlers before wildcard (mitt-C02).
- symbols: Support symbol event names (mitt-C03).
- off-one: Remove one duplicate only (mitt-C04).
- off-all: Remove all per type safely (mitt-C05).
- map: Use supplied registration Map (mitt-C06).
- isolation: Separate emitters and detached methods (mitt-C07).
- snapshot: Snapshot current typed handler list (mitt-C08).
- throw: Handler exception stops dispatch (mitt-C09).
- case-sensitive: Distinct case and unknown events (mitt-C10).

Additional statement-level behavior is required even where one case samples several values. Excluded: TypeScript types, browser/UMD/CommonJS builds, size/performance targets, manually emitting wildcard event, asynchronous delivery, invalid handlers, wildcard registration mutation timing.

This bootstrap captures a practical core, not total upstream compatibility. Upstream tests were inspected; they are not copied into or invoked by this independent suite.
