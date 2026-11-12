# Builder report

## Launch and test

- Launch with `node index.mjs --port N --dir DIR`. Supply an existing private directory and a free TCP port. The server listens on IPv4 loopback.
- Run `node --test` from the candidate directory. The integration tests use Node's built-in test runner, child processes, and loopback TCP. The restricted shell denied loopback binding with `EPERM`. The tests passed with local networking permitted.

## Implementation

- The request parser retains its framing state across TCP chunks. The server works with byte buffers and base64 map keys, so binary input survives comparisons, replies, and persistence.
- Commands and transaction bodies execute synchronously. Each EXEC uses one millisecond timestamp for its entire queue. Deadlines and integer operations use BigInt. WATCH registers per connection and checks for both mutations and expiration before EXEC.
- SAVE and orderly SIGTERM both snapshot the current state. Each snapshot writes and syncs a temporary file, renames it into place, and syncs the directory before returning or exiting. On startup, expired entries are dropped using their original absolute deadlines.

## Interpretations and limitations

- The bounded command forms use RESP2 arrays of bulk strings on input. LPOP and RPOP remove one element. Hash and set output follows the in-memory traversal order.
- Expiration is checked on lookup, at EXEC for watched keys, and during snapshots. Idle expired entries can occupy memory until one of those checks. Snapshot writes hold the event loop while serializing and syncing.
- The directory is private to one running instance. The on-disk format is versioned JSON with base64 bytes and decimal deadlines. SAVE provides a durable snapshot even after abrupt termination. Automatic durability of later writes requires orderly SIGTERM.
- No ambiguity remains about large positive durations or transaction time. The implementation rejects absolute-deadline overflow and implements the documented error strings. Redis-wide command extensions and additional syntax are outside the bundle.
- The actual redis-cli binary was unavailable on PATH. An independent RESP2 TCP test client verified raw response types, fragmentation, pipelining, and byte preservation.

## Validation

Nine integration tests cover the registered acceptance entries. They exercise binary RESP2 framing, signed integer limits and preservation on errors, string conditions and aggregate semantics, exact large TTLs, expiry and WATCH across clients, nested EXEC replies, one-millisecond expiry within a long EXEC, SAVE followed by SIGKILL, and SIGTERM/restart with and without a prior SAVE. Both SIGTERM cases verify post-write values and deletions, binary contents across all four data types, and expiry during downtime. The source modules and test file also pass `node --check`.
