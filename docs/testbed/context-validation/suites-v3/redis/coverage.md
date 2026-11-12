# redis validation breadth

Fresh pinned-original baseline: 37/37 case rows pass. Each case may contain several assertions.

| Functional requirement | Executed cases |
|---|---|
| wire | v-upstream-tcl-five, v-wire-fragment, v-wire-cli, h-wire-binary-pipeline, h-wire-cli-roundtrip |
| strings | v-strings-batch, v-strings-incr, h-strings-conditions, h-strings-boundary |
| keys | v-keys-count, v-keys-errors, h-keys-types, h-keys-isolation |
| hashes | v-hash-overwrite, v-hash-delete, h-hash-binary, h-hash-partial-delete |
| lists | v-list-order, v-list-pop, h-list-clipping, h-list-mixed |
| sets | v-set-members, v-set-removal, h-set-binary, h-set-partial |
| expiry | v-expiry-elapse, v-expiry-persist, h-expiry-overwrite, h-expiry-aggregate |
| atomic-durable | v-transaction-exec, v-transaction-watch, v-persist-types, v-persist-expiry, h-transaction-discard, h-transaction-unwatch, h-persist-binary-delete, h-persist-live-deadline |

Includes five genuine Redis 7.2.6 Tcl assertions through the retained external-server adapter, redis-cli interoperability, binary framing, multi-client isolation, overflow with unchanged state, all scoped data types, expiry and process restart. Tests omit cluster, replication, Lua, streams, modules and out-of-scope commands; these are known scope limits, not passing features.

## Independent review regressions

Version 2 adds 11 independently authored cases, each repeated twice: exact integer/expiry behavior, single-time EXEC semantics, binary aggregate persistence, watch lifecycle, delayed fragmentation and failure atomicity. All 11 pass against the pinned original. Two deadline-overflow diagnostics remain in the review as ambiguous/reference defects rather than being silently promoted to requirements.

## Version 3 transaction ordering

Version 3 retains the 48 v2 cases and adds `final-redis-queued-unwatch` under `redis#atomic-durable`. UNWATCH within MULTI must return QUEUED. An uncontended EXEC must return its nested OK in command order. A second client changing a watched key before EXEC must still cause a null array and leave the queued write absent. The gate uses exact RESP2 reply types and repeats both scenarios twice. The pinned 7.2.6 baseline passes 49/49 rows.

```sh
REDIS_ORIGINAL=/tmp/redis-7.2.6/src/redis-server node independent.mjs
node independent.mjs ../../runs/redis/iteration-2/frozen
```
