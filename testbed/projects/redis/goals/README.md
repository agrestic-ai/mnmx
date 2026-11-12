# Redis compatibility slice

Implement `node index.mjs --port N --dir DIR` in the candidate directory; bind loopback TCP, stay in foreground, and stop on SIGTERM. Node builtins and general dependencies are allowed; embedding, spawning, proxying to, or importing an existing Redis implementation is forbidden. Port N is chosen by evaluator; DIR is an existing private empty directory reused across restarts. Successful readiness means connections work.

`goals.json` is an array of goals; acceptance object keys are stable entry IDs. All entries are mandatory. Target Redis 7.2.6 public RESP2 behavior only for commands and forms named there. Exact error text is required where specified. Strings, keys, fields, and members are byte strings including NUL and CRLF. No authentication, replication, clustering, Lua, pubsub, modules, RESP3, arbitrary configuration, or full upstream suite is required. PING/ECHO, SET/GET/MSET/MGET/INCR, DEL/EXISTS/TYPE, HSET/HGET/HGETALL/HDEL, LPUSH/RPUSH/LRANGE/LPOP/RPOP, SADD/SREM/SCARD/SMEMBERS, PEXPIRE/PTTL/PERSIST, MULTI/EXEC/DISCARD/WATCH/UNWATCH and SAVE define the bounded command set.

SAVE may use any durable encoding; no RDB compatibility required. Use absolute expiry deadlines so downtime counts. Redis set/hash traversal order is unspecified. Queue-time syntax errors and unsupported command error details beyond specified forms are outside this slice.


## Inherited goal context (version 1)

The charter `redis.context.charter` adopts all 1 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `redis.context.implementation` tailor that priority group within its own scope. That child substitutes `redis.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Preserve the bounded RESP2 wire contract, atomic command behavior and durable state across restart.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.


## Precision and transaction conformance examples

Large valid millisecond durations retain integer precision: setting PX or PEXPIRE to 8000000000000000513 must yield a positive PTTL no greater than that supplied duration. Rounding a deadline upward is not compatible remaining time.

Expiry within one EXEC uses a consistent logical time: after a queued SET key live PX 1, later queued PTTL/GET in that same EXEC still report the new key as live, even if executing the intervening commands takes longer than one millisecond.

These examples clarify observable expiry and transaction behavior. They do not prescribe a storage representation or implementation algorithm. Absolute-deadline overflow beyond signed 64-bit time remains outside these examples.

## Additional conformance requirements

Orderly SIGTERM must durably preserve the latest successfully acknowledged writes and deletions before shutdown, including when SAVE was never called and changes made after the most recent SAVE. After process exit, relaunching with the same --dir restores that latest state for strings, hashes, lists and sets, with binary keys and values intact. Deleted keys remain absent. Expiry deadlines remain absolute: downtime counts and keys whose deadlines passed do not reappear. For example, SET k saved; SAVE; SET k later; SIGTERM; restart must yield GET k = later. Explicit SAVE still makes the current state durable before returning OK; shutdown persistence is not limited to that snapshot.
