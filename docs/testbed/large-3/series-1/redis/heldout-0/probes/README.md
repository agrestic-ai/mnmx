# Evaluator: Redis 7.2.6 bounded compatibility

Builder input is only `../bundle/README.md` and `../bundle/goals.json`. No candidate is built here. Source and acceptance fixtures remain evaluator-only. Original Redis BSD-3-Clause source archive, SHA-256, release tag identity and license are retained in `source/`; binaries stay in `/tmp`.

## Reproduction

Prerequisites: Node 22+, C compiler/make, tar, bash, Tcl 8.5+. `node prepare-original.mjs` checks the retained archive hash, builds in a fresh temporary directory and prints JSON paths `adapter`, `source`, `redisCli`. Set `REDIS_CLI` to that emitted absolute `redisCli` path. Run:

```
REDIS_CLI=/absolute/path/to/redis-cli node visible.mjs /absolute/candidate
REDIS_CLI=/absolute/path/to/redis-cli node heldout.mjs /absolute/candidate
node upstream.mjs /absolute/candidate /absolute/extracted/redis-7.2.6
```

Replace candidate with emitted adapter for original baseline. All runners use the same launch/probes for original and reconstruction. Existing baseline used `/tmp/redis-7.2.6` and `/tmp/redis-original-adapter` (retained adapter template under source). Running requires loopback TCP permissions; request sandbox network escalation before executing. An infrastructure row means environment setup failed, not product failure. Missing startup entrypoint is a product failure. Candidate files are never changed by harness; all data goes in private temporary dirs. Each case gets fresh server/data, 5s case timeout (2s startup readiness), socket cleanup, SIGTERM then SIGKILL fallback. Ports are ephemeral-reserved before launch; a normal OS race is possible. Do not run the two splits concurrently against the same process: each runner starts its own isolated process per case.

`visible.mjs` emits a JSON array of 19 rows; `heldout.mjs` emits 18 distinct rows. Each `{id,goalId,entryId,status,details}` maps to `cases.json`; all eight acceptance entries have at least two cases in each split. Hold heldout code/results away from builders until all live repair loops end. The `visible-support/` directory and `shared.mjs` must accompany the visible runner. `REDIS_CLI` is a genuine Redis client executable used only by evaluator to connect to candidate, never a server backend.

## Exact upstream execution

Visible case `v-upstream-tcl-five` extracts a retained unmodified copy of the released `tests/` and `runtest` into a temporary evaluator directory, then executes Tcl against the candidate's TCP port using upstream `--host --port --singledb --only`. Five original assertions execute: `SET and GET an item`, `SET and GET an empty item` (`tests/unit/type/string.tcl`), `MULTI / EXEC basics`, `DISCARD`, and `Nested MULTI are not allowed` (`tests/unit/multi.tcl`). Exactly five `[ok]` lines and the upstream success banner are required. All other upstream tests are skipped. This is unmodified upstream test bodies via an adapted external harness, not a claim of full upstream compatibility. `upstream.mjs` independently reproduces the same selection from the complete original source; its complete original baseline log is retained.

The other 36 cases are adapted public-contract probes, not copied upstream assertions. Their split inputs differ: e.g. fragmented binary echo versus binary-key pipelining; simple numeric rejection versus 64-bit overflow; watch invalidation versus UNWATCH; all-type roundtrip versus binary/deletion snapshot. See evidence-map.md for the evidence behind each entry.

## Third-party suite investigation (2026-11-11)

[redis-rs](https://github.com/redis-rs/redis-rs/blob/main/README.md) supplies client integration tests and custom server binary configuration, but its broad current integration scope includes modules, sentinel and cluster; no redis-rs execution is claimed here. [resp-compatibility](https://github.com/tair-opensource/resp-compatibility) (formerly compatibility-test-suite-for-redis) supplies Python/redis-py command/result fixtures and host/port/testfile selection through Redis 7.2.0. Its published breadth exceeds this bounded subset. It was inspected, not executed or used as a pinned oracle. We selected the released Redis Tcl suite because it is shipped with our exact pinned reference and already supports external compatible implementations. Genuine redis-cli interoperability also executes in both acceptance splits.

External harness adaptation: `visible-support/external-harness.patch` removes unconditional FLUSHALL/FUNCTION FLUSH setup from tests/support/server.tcl during temporary extraction. Fresh isolated test server replaces this reset. Test bodies are byte-identical. --singledb skips SELECT; the selected start_server blocks use no configuration overrides, so CONFIG paths are inactive. Tcl client uses no AUTH/HELLO handshake. The top-level string-unit allocator guard normally issues INFO via helper s; a second explicit helper patch returns empty mem_allocator in external mode, keeping allocator-only tests skipped without making INFO a product requirement. Both original unit files/test bodies remain byte-identical. No requirement for FUNCTION/FLUSHALL/CONFIG/INFO was added. The original standalone upstream log predates this setup adaptation; baseline adapted-upstream.log records the final same-as-candidate harness.

`REDIS_CLI=/path/redis-cli node audit-upstream.mjs /path/original-adapter` reruns the actual-command MONITOR audit against the original (never required of candidates). Final observed commands are only SET, GET, DEL, RPUSH, MULTI, LRANGE, PING, EXEC, DISCARD; baseline/upstream-command-monitor.log retains the trace.
