# Builder report

Implemented the specified standalone RESP2 slice using Node.js built-ins. Binary keys and aggregate members use lossless base64 map identities; values remain buffers in memory. Commands execute synchronously on the event loop, including all commands in an EXEC, so other connections cannot interleave within one transaction. WATCH versions are updated on mutations and lazy expiry. Snapshots are written to a temporary file, synchronized and renamed, with absolute expiry times.

## Assumptions and resolutions

- The supplied directory exists and is writable, as stated. An internal `state.json` file is used for snapshots; no RDB interoperability is implied.
- The lifecycle language requires orderly termination and relaunch to preserve data, so SIGTERM saves in addition to explicit SAVE.
- Expiration is lazy: expired entries are removed when accessed or before saving, and therefore behave as absent. Set and hash response order is intentionally unspecified.
- Queue-time syntax and unsupported-command error details were explicitly outside scope. The implementation checks arity before queuing but does not implement Redis transaction abort semantics for queue-time errors.
- No further ambiguity was found in the supplied behavioral entries. The implementation deliberately does not implement excluded Redis features or command variants beyond the documented slice.

## Validation

- `node --check index.mjs` passed.
- `node --test` passed both integration tests with local loopback access (sandbox escalation was needed). The tests cover binary and fragmented requests, pipelining, strings and integer overflow, aggregates, key deletion and types, expiry, conditional SET, WATCH/EXEC across clients, DISCARD, SAVE, restart, and deadline expiration.
- `redis-cli` was not installed in the execution environment, so interoperability was exercised using a RESP2 TCP client in the test suite rather than the CLI itself.

## Known limitations

The protocol and command set are intentionally bounded by the supplied requirements. Inline parsing supports simple whitespace-delimited commands only. Persistence is snapshot based; writes since the last SAVE are saved on orderly SIGTERM but are not guaranteed after an abrupt crash. Very large collections and values are held in memory and no production resource controls are provided.
