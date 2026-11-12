# Repair report

Repeated WATCH calls retain each key's original version snapshot, so a mutation between WATCH calls still aborts EXEC. UNWATCH is queued inside MULTI and executes in order only after the watch conflict check; outside MULTI it clears watches immediately.

Validation: `node regression-test.mjs` passed using Node v26.13.0 with local TCP access. It covers both reported two-client failures, a clean queued UNWATCH, immediate UNWATCH, DISCARD clearing watches, and string, hash, list, set, and SAVE smoke checks. The first sandboxed run could not bind local TCP; the test passed with escalated local TCP access.
