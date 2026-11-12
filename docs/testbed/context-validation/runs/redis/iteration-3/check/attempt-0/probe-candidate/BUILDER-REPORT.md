# Builder report

Run `node index.mjs --port N --dir DIR` with an existing data directory. The server listens on IPv4 loopback and handles SIGTERM. The implementation uses Node built-ins and requires no dependency installation.

## Interpretations

- A successful `SAVE` defines the durable state. I interpreted “orderly termination and relaunch” as reopening the last saved snapshot. SIGTERM closes the listener and clients. Writes made after the last successful `SAVE` are volatile.
- Expiry uses absolute epoch milliseconds held as signed 64-bit integers. Each standalone command reads the clock once. `EXEC` shares one clock reading across its watch check and queued commands. Key access, watch checks, saving, and loading discard expired entries as needed.
- `INCR` uses canonical signed decimal text, including strict handling of leading zeroes, whitespace, and integer bounds. The same integer parser handles list offsets and time arguments.
- `LPOP` and `RPOP` support the single-element form. `PEXPIRE` supports the key-and-duration form. Hash and set traversal uses the storage iteration order, which callers may treat as unspecified.
- The organizational context in the bundle guides implementation and does not add server commands or interfaces.

## Verification

- `node --check` passed for the entry point, protocol reader, command handlers, database, and test file.
- `node --test` passed all seven integration tests on Node 26.13.0. The tests use actual TCP clients and cover request fragmentation, ordered pipelines and backpressure, binary identity, aggregate semantics, signed 64-bit arithmetic, both large-duration expiry paths, the one-millisecond expiry inside `EXEC`, cross-client watch invalidation, and persistence through repeated SIGTERM and relaunch.
- The default sandbox denied loopback binding. The successful integration runs used permission to run the loopback tests outside that sandbox.
- `redis-cli` was unavailable. The integration tests exercised the RESP2 bulk-array request and reply formats directly.

## Limits

- The server is scoped to the bundled Redis 7.2.6 RESP2 command forms. Inline convenience parsing handles unquoted words separated by spaces or tabs. Malformed requests and command forms outside the bundle have no compatibility guarantee.
- Expiry is lazy between accesses. Snapshots serialize the in-memory dataset synchronously and atomically replace a private JSON file. List storage uses arrays. These choices favor clarity for the bounded slice.
