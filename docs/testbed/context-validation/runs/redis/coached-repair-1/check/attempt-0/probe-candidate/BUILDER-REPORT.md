# Builder report

## Coached repair after iteration 2

This repair started from the frozen Redis reconstruction and used final-review findings. `UNWATCH` now joins the ordinary command queue during `MULTI`. `EXEC` checks the watch versions before running queued commands, so an external mutation returns a RESP2 null array and leaves queued writes unapplied. With no invalidation, `EXEC` includes the queued `UNWATCH` reply in order. Outside `MULTI`, `UNWATCH` clears watches immediately.

The TCP regression covers all three paths and distinguishes null arrays from null bulk strings. It reproduced the premature `OK` reply before the change.

The candidate already allowed `SAVE` inside a transaction. In that form, the snapshot now uses the `EXEC` timestamp to check deadlines, which prevents `SAVE` from expiring keys that are live for subsequent commands in the same transaction. A local regression queues a 1 ms `SET`, 25,000 `PING` commands, `SAVE`, `PTTL`, and `GET`, and checks expiration again after `EXEC`. The pinned reference rejects `SAVE` at queue time. The bundle leaves this interaction ambiguous, so the timing repair preserves the candidate’s existing behavior and carries no pinned compatibility claim for `SAVE` inside `MULTI`.

## Implementation and scope

Implemented the bounded RESP2 server in `index.mjs`, launched with `node index.mjs --port N --dir DIR`. It uses binary-safe in-memory values, lazy absolute-deadline expiration, per-key modification versions for WATCH, and a JSON snapshot under the supplied directory. SAVE synchronously writes and syncs a temporary file, renames it, and syncs the directory; SIGTERM also saves. EXEC evaluates its queued commands against one logical millisecond timestamp.

Assumptions and ambiguities: Only the commands and argument forms named in the supplied contract are supported; queue-time syntax error handling and unsupported-command details are outside its scope. Snapshot encoding is private to this implementation. Set and hash iteration order is unspecified. Expiration is lazy, and expired keys are removed when observed or saved. No background eviction is needed for the stated behavior.

`node test.mjs` passed with loopback networking enabled outside the default sandbox. The focused behavioral suite covers fragmented and pipelined RESP, binary strings, wrong arity, numeric and aggregate operations, large expiry precision, cross-client WATCH invalidation, consistent EXEC time, SAVE and restart of all aggregate types.
