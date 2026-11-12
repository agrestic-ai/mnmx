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
