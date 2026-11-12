# Builder report

Implemented the scoped ESM cache as a Map subclass with an ordered internal Map. The implementation enforces the target capacity immediately, promotes successful `get` calls, removes expired entries lazily on reads and enumeration, and invokes the eviction callback for capacity, resize, explicit eviction, and expiration removals. Explicit delete and clear do not notify.

## Assumptions and ambiguities

- Capacity must be a finite positive integer; the stated requirements explicitly reject nonpositive sizes but do not define fractional, missing, or infinite sizes.
- Expired entries remain stored until encountered, and `expiresIn` clamps expired remaining time to zero without deleting them. A zero or negative numeric maxAge expires immediately.
- Resize and evict do not specify a return value. Evict first removes expired entries, then retains at least one live entry where possible. Callback ordering follows oldest-first removal.
- This implementation uses one generation and strictly bounds retention. The specification explicitly permits, but does not require, two generations and temporary extra retention.

## Validation

`npm test` passed all four behavioral tests on Node v26.13.0. Tests cover validation, identity and undefined values, updates, pressure and callbacks, deletion and clear, per-item expiration and TTL, iteration and forEach, resize, and explicit eviction. No external dependencies or build step are needed.

## Limitations

The reconstruction addresses the listed compatibility slice, not unspecified upstream behaviors or exact two-generation timing and ordering. Node 22 compatibility follows from the standard language APIs used but was not run on a Node 22 binary in this environment.
