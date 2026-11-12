# Evidence, inventory and scope

Reference: retained Redis 7.2.6 release archive, BSD-3-Clause, hash in source/identity.json. Intent is explicit Redis RESP2 compatibility for the named command subset; this is deliberate compatibility preservation, not a general product redesign. Confidence is observed baseline for registered examples; broader combinations are contract requirements but not exhaustively tested. No known goal/baseline conflict remains.

| Entry / feature inventory | Original source evidence inside archive | Executed evidence |
|---|---|---|
| wire: binary framing, fragmented requests, pipeline and client interoperability | src/networking.c; tests/support/redis.tcl | v/h wire probes, real redis-cli, five direct Tcl cases |
| strings: conditions, batch reads/writes, integer mutation/rejection | src/t_string.c; tests/unit/type/string.tcl | v strings batch/incr; h conditions/boundary |
| keys: counts, type, exact type/arity errors and nonmutation | src/db.c; src/server.c; src/object.c | v keys count/errors; h types/isolation |
| hashes: field creation/overwrite, traversal/delete and binary fields | src/t_hash.c; tests/unit/type/hash.tcl | v hash overwrite/delete; h binary/partial-delete |
| lists: ordering, range clipping, left/right removal, empty deletion | src/t_list.c; tests/unit/type/list.tcl | v list order/pop; h clipping/mixed |
| sets: uniqueness, unordered enumeration, removal and binary membership | src/t_set.c; tests/unit/type/set.tcl | v set members/removal; h binary/partial |
| expiry: deadlines, sentinels, persistence removal, overwrite semantics | src/expire.c; src/t_string.c; tests/unit/expire.tcl | v expiry elapse/persist; h overwrite/aggregate |
| atomic-durable: ordered queue, discard, watches, snapshots and deadlines across restart | src/multi.c; src/rdb.c; tests/unit/multi.tcl | v exec/watch/types/expiry; h discard/unwatch/binary-delete/live-deadline; direct Tcl transaction tests |

All v/h probes except `v-upstream-tcl-five` are **adapted** executable public-contract checks: synthetic inputs, Node RESP parser, no copied Tcl assertion bodies. Direct upstream test bodies remain unchanged and their original paths and names are fixed in visible-support/upstream.mjs. Entire unmodified released Tcl suite is retained in the source archive and its tests-only subset archive for reproducibility; excluded test units do not become acceptance requirements.

Coverage is a bounded slice: command variants, RESP3, authentication, ACL, cluster, replication, scripting, pubsub, modules, blocking lists, RDB file format, AOF and crash recovery are excluded. Persistence means successful SAVE followed by orderly process shutdown/relaunch, including time elapsed during downtime. No candidate/reconstruction or replay convergence evidence exists at bootstrap.

External harness adaptation: `visible-support/external-harness.patch` removes unconditional FLUSHALL/FUNCTION FLUSH setup from tests/support/server.tcl during temporary extraction. Fresh isolated test server replaces this reset. Test bodies are byte-identical. --singledb skips SELECT; the selected start_server blocks use no configuration overrides, so CONFIG paths are inactive. Tcl client uses no AUTH/HELLO handshake. The top-level string-unit allocator guard normally issues INFO via helper s; a second explicit helper patch returns empty mem_allocator in external mode, keeping allocator-only tests skipped without making INFO a product requirement. Both original unit files/test bodies remain byte-identical. No requirement for FUNCTION/FLUSHALL/CONFIG/INFO was added. The original standalone upstream log predates this setup adaptation; baseline adapted-upstream.log records the final same-as-candidate harness.
