# Redis iteration 1 independent review

**Compatibility incomplete.** The frozen reconstruction passed all 37 registered rows, including both redis-cli checks and the five upstream Tcl assertions grouped into one row. The pinned Redis 7.2.6 baseline also passed all 37. Independent probes reproduced three failures on valid inputs across two trials per target. Two probes exercise one deadline-precision defect through distinct command forms. A separate defect lets a key expire between commands in a single EXEC.

The input bundle and frozen files matched the replay and trusted-check manifests. The independent runner used Python 3.9.6 and raw loopback RESP2, launching the frozen Node candidate through its documented entry point with Node v26.13.0. Each probe used a private temporary data directory. The baseline was the retained Redis 7.2.6 binary, SHA-256 `ba2637d7a72ab3cba205eef456c225e516e719609be7150e9f3cda592178c2f3`. Its independent runs kept Redis's normal graceful-save configuration. The existing registered baseline uses a wrapper with background save disabled. Both restart probes explicitly issue SAVE before SIGTERM.

## Executed failures on valid inputs

| Stable case ID | Goal entries | Expected and pinned original | Frozen reconstruction | Classification |
| --- | --- | --- | --- | --- |
| `r1-expiry-pexpire-precision` | `redis#expiry`, `redis#wire` | After `PEXPIRE huge 8000000000000000513`, immediate PTTL must be at most that duration. Original returned integer `8000000000000000513`. | PEXPIRE returned 1. PTTL returned integer `8000000000000001000`. | Clear goal ignored |
| `r1-expiry-set-px-precision` | `redis#expiry`, `redis#strings`, `redis#wire` | The same upper bound applies after `SET huge v NX PX 8000000000000000513`. Original returned integer `8000000000000000513`. | SET returned OK. PTTL returned integer `8000000000000001000`. | Clear goal ignored |
| `r1-exec-atomic-expiry` | `redis#atomic-durable`, `redis#expiry` | Queue `SET t live PX 1`, GET, 25,000 PINGs, PTTL and a second GET. Both GETs see `live` and PTTL is 1 inside the same EXEC. Original returned those replies. | The first GET returned `live`. The last PTTL returned -2 and the last GET returned null bulk. All commands queued and the intervening PINGs completed. | Clear goal ignored |

The frozen implementation parses the durations as BigInt, then converts them to Number when building absolute deadlines (`frozen/index.mjs:104–111`). The transaction executes queued commands synchronously, while lookups, deadline assignment and TTL reads use fresh calls to `Date.now()` (`frozen/index.mjs:14–17,85–90,108–111`). The pinned original holds the command time through nested execution (`src/server.c:212–226,1141–1148,3507` and `src/multi.c:148–245` in the retained source). These cases can strengthen the suite under their existing goal IDs.

## Signed deadline overflow

- `r1-expiry-pexpire-overflow` exposed a goal gap. The bundle does not spell out what happens when the duration fits in a signed 64-bit integer but the absolute epoch deadline overflows. With duration `9223372036854775807`, the pinned PEXPIRE returns an error and leaves PTTL at -1. The reconstruction returns 1 and assigns a deadline. The probe measures rejection and preservation of state. It records the error text without requiring it.
- `r1-expiry-set-px-overflow-restart` reproduced an original defect. The pinned SET PX accepts the same duration, immediately reports a huge positive PTTL, returns the changed value, reports successful SAVE and exits normally on SIGTERM. The key disappears after restart. The retained source attempts a check after a signed addition in `src/t_string.c:164–184`, while `src/db.c:1730–1743` treats a negative deadline as live and the RDB load path in `src/rdb.c:3264–3270` drops deadlines in the past. These paths are consistent with the observed loss. The reconstruction retained the value but emitted a PTTL beyond the signed 64-bit RESP2 integer range. This diagnostic is outside the three failures on valid absolute deadlines. A clarification can specify rejection before mutation for both PX forms and preserve the durability requirement without copying the observed loss.

## Registered evidence and additional passes

| Protected entry | Registered candidate and baseline | Additional passing evidence |
| --- | --- | --- |
| `wire` | 5/5 each | Delayed binary fragments, mixed-case pipeline, exact RESP tags and signed integers, nested transaction errors and null replies |
| `strings` | 4/4 each | Signed integer endpoints, invalid binary integer leaves state intact, conditional PX preserves an existing expiry, MSET duplicate-key order |
| `keys` | 4/4 each | Binary keys, duplicate EXISTS and DEL, expired key removal, wrong-type responses in nested replies |
| `hashes` | 4/4 each | Byte-distinct fields, empty fields and values, mutation with an expiry, binary fields and values across restart |
| `lists` | 4/4 each | Signed 64-bit LRANGE endpoints, empty and binary values, final removal, expiry through a pop, binary list across restart |
| `sets` | 4/4 each | Byte-distinct invalid UTF-8 members, no-op duplicate add, expiry through mutations, binary set across restart |
| `expiry` | 4/4 each | Ordinary expiry survives in-place changes, negative PEXPIRE deletes immediately, a saved key expires during downtime |
| `atomic-durable` | 8/8 each | Queued state stays private, runtime errors preserve later results, watched expiry aborts with a null array, EXEC and DISCARD clear watches, no-op SADD preserves a watch, SAVE and SIGTERM/relaunch with connected clients |

The registered parser converts integer replies to JavaScript Number and decodes RESP2 null bulk and null array as the same JavaScript value. Its fragmentation helper issues adjacent writes without waiting between them, and its shutdown helper can fall back to SIGKILL. These are coverage weaknesses. No registered row was found to make a false claim for its exercised scenario. The independent runner checks those distinctions directly.

The standalone implementation constraint passed source inspection. The candidate entry imports only Node built-ins and implements the command handlers and persistence itself. The synchronous command path and shared state are straightforward to follow. No pinned qualitative judge was run. The evaluation did not exhaust combinations of watched keys and external mutations, sustained concurrent or large-value workloads, filesystem errors during SAVE, or short deadline boundaries across repeated standalone calls. The public exclusions in the bundle remain outside acceptance.

## Reproduce

Run from the Redis iteration directory with local loopback TCP available. The runner reports failures as JSON observations. It creates isolated data directories and repeats each case twice by default.

```sh
python3 review/probes.py candidate frozen
python3 review/probes.py original /tmp/redis-7.2.6/src/redis-server
```

The [probe source](probes.py), [candidate observations](candidate-probes.json), [baseline observations](original-probes.json), [classified results](results.json) and [pre-inspection plan](plan.md) accompany this report. The [registered results](../check/attempt-0/results.json) remain the measured evidence for the original 37 rows.
