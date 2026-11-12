# Redis compatibility slice

Implement `node index.mjs --port N --dir DIR` in the candidate directory; bind loopback TCP, stay in foreground, and stop on SIGTERM. Node builtins and general dependencies are allowed; embedding, spawning, proxying to, or importing an existing Redis implementation is forbidden. Port N is chosen by evaluator; DIR is an existing private empty directory reused across restarts. Successful readiness means connections work.

`goals.json` is an array of goals; acceptance object keys are stable entry IDs. All entries are mandatory. Target Redis 7.2.6 public RESP2 behavior only for commands and forms named there. Exact error text is required where specified. Strings, keys, fields, and members are byte strings including NUL and CRLF. No authentication, replication, clustering, Lua, pubsub, modules, RESP3, arbitrary configuration, or full upstream suite is required. PING/ECHO, SET/GET/MSET/MGET/INCR, DEL/EXISTS/TYPE, HSET/HGET/HGETALL/HDEL, LPUSH/RPUSH/LRANGE/LPOP/RPOP, SADD/SREM/SCARD/SMEMBERS, PEXPIRE/PTTL/PERSIST, MULTI/EXEC/DISCARD/WATCH/UNWATCH and SAVE define the bounded command set.

SAVE may use any durable encoding; no RDB compatibility required. Use absolute expiry deadlines so downtime counts. Redis set/hash traversal order is unspecified. Queue-time syntax errors and unsupported command error details beyond specified forms are outside this slice.
