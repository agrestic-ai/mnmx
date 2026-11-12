# Redis iteration 4 independent review

**Pass.** The frozen reconstruction passes 53 of 53 registered v4 cases: 19 visible, 18 heldout, and 16 independent. The pinned Redis 7.2.6 baseline also passes all 53. The engine demonstrates all eight protected acceptance entries and reports no blocks. Bundle, suite, engine, archive payload, pinned reference binary, and measurement identities match. The independently tested tree came from the frozen archive and matched its file manifest after testing. [Identity](identity.json) · [Per-case comparison](case-evidence.json) · [Engine measurement](../check/attempt-0/measurement.json)

## Orderly shutdown

All four shutdown cases passed twice in fresh data directories. All eight source processes were alive when sent SIGTERM and exited 0 without a forced kill. The revised requirement is part of the protected `atomic-durable` entry. [Requirement](../bundle/goals.json) · [Raw RESP2 trials](sigterm-candidate.json)

| Case | Observed after relaunch |
|---|---|
| `redis-sigterm-without-save` | Both clients' acknowledged writes survived, including the increment from a second connection. |
| `redis-sigterm-after-save` | The replacement and new key survived. The deleted string and hash remained absent. |
| `redis-sigterm-binary-types` | Both binary keys and their string values, the hash fields and values, list order and duplicate values, and set members survived byte-for-byte. |
| `redis-sigterm-absolute-expiry` | After about 1.7 seconds of downtime, the short-lived string was absent. The long-lived hash survived with approximately 10.24 seconds left, consistent with its original deadline. |

## Explicit SAVE acknowledgment

A supplemental probe passed twice on the candidate and twice on the pinned reference. It copied the data directory immediately after SAVE returned OK, overwrote a string and deleted a hash on the live server, then opened the copy in a separate process before terminating the source. The copy restored the four saved data types with their binary contents and preserved an earlier deletion. This probes the SAVE acknowledgment independently of the orderly shutdown path. [Probe](save-ack-probe.py) · [Candidate trials](save-ack-candidate.json) · [Reference trials](save-ack-original.json)

Source review found a standalone Node TCP server with a local RESP2 parser and database. SAVE and SIGTERM call the same synchronous persistence routine. The routine writes and synchronizes a temporary snapshot, renames it, synchronizes the directory, and restores absolute millisecond deadlines from disk. The protocol used a fresh builder context and instruction-based isolation on a shared filesystem. Redis execution required approved local loopback because the default sandbox denied binding. [Server](../frozen/index.mjs#L62) · [Persistence](../frozen/database.mjs#L111) · [SAVE handler](../frozen/commands.mjs#L191) · [Replay protocol](../replay-protocol.json) · [Default sandbox evidence](save-ack-default-sandbox.json)

## Reproduce

Run from this review directory with Node and Python 3 and local loopback access.

```sh
replay_dir="$(mktemp -d)"
COPYFILE_DISABLE=1 tar -xzf ../reconstruction.tar.gz -C "$replay_dir"
python3 -B ../../../../suites-v4/redis/independent.py candidate "$replay_dir" --repeat 2 \
  --case redis-sigterm-without-save --case redis-sigterm-after-save \
  --case redis-sigterm-binary-types --case redis-sigterm-absolute-expiry
python3 -B save-ack-probe.py candidate "$replay_dir"
python3 -B save-ack-probe.py original /tmp/redis-7.2.6/src/redis-server
```
