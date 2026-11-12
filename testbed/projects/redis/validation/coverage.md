# redis validation breadth

The Redis 7.2.6 baseline passes all 53 case rows. Each case can contain several assertions.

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

## Version 4 orderly shutdown

Version 4 retains all 49 v3 rows and adds four under `redis#atomic-durable`. The RESP2 runner sends SIGTERM with clients connected, waits for the process to stop, and starts a new process using the same directory. Each case runs twice in a fresh directory.

| Case | Redis 7.2.6 | Frozen iteration 3 under the clarified requirement | Observed iteration 3 result |
|---|---|---|---|
| `redis-sigterm-without-save` | Pass twice | Fail twice | Both acknowledged strings were absent on relaunch. |
| `redis-sigterm-after-save` | Pass twice | Fail twice | The old value and both deleted keys reappeared. The inserted key was absent. |
| `redis-sigterm-binary-types` | Pass twice | Fail twice | The acknowledged strings, hash, list and set were absent. |
| `redis-sigterm-absolute-expiry` | Pass twice | Fail twice | The shorter-lived string survived past its deadline. The hash lost its deadline. |

The prior review identified ambiguity about whether SIGTERM should preserve state beyond the last SAVE. The new rows exercise the clarified contract. They cover both a clean run without SAVE and acknowledged changes after SAVE. The expiry case measures elapsed downtime and checks the remaining time of a surviving hash against its pre-shutdown deadline. All four iteration 3 failures occurred after successful write acknowledgments and SIGTERM without a forced kill. [Prior review](../../runs/redis/iteration-3/review/report.md) · [Redis 7.2.6 evidence](baseline-independent.json) · [Iteration 3 evidence](iteration-3-shutdown-control.json)

The default sandbox returned a loopback bind permission error. The successful execution used approved local loopback access. The harness reports loopback permission or other execution errors separately from assertions about observable behavior. [Baseline provenance](baseline-provenance.json)

From this directory, with loopback access and the pinned baseline available:

```sh
REDIS_ORIGINAL=/tmp/redis-7.2.6/src/redis-server node independent.mjs
python3 independent.py candidate ../../runs/redis/iteration-3/frozen --repeat 2 \
  --case redis-sigterm-without-save --case redis-sigterm-after-save \
  --case redis-sigterm-binary-types --case redis-sigterm-absolute-expiry
shasum -a 256 -c suite-manifest.sha256
```
