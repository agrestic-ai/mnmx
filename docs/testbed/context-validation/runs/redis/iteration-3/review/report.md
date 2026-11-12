# Redis iteration 3 independent review

The frozen goals-only reconstruction passes all 49 v3 cases, including 19 visible, 18 heldout and 12 independent rows. The pinned Redis 7.2.6 baseline also passes all 49. The engine verdict is pass with all eight protected entries demonstrated. The bundle and source bundle match the input manifest. The suite, frozen directory and archive payload match their manifests, and the archive digest and baseline executable digest match the recorded identities. [Identity](identity.json) · [Case-by-case comparison](case-evidence.json) · [Registered results](../check/attempt-0/results.json) · [Engine measurement](../check/attempt-0/measurement.json)

I reran queued UNWATCH, both large TTL gates, and single-time EXEC twice each on a clean extraction. All passed. Queued UNWATCH returned QUEUED and appeared in the uncontended EXEC reply. A concurrent write to the watched key still caused a null-array EXEC and left the queued write absent. The previous goal-only iteration had failed both behaviors when tested against the added v3 case. [Independent reruns](key-regressions.json) · [Previous v3 check](../../iteration-2/final-review/v3-independent-frozen.json)

Three additional cases passed twice on both targets. Binary keys that differ only in an invalid UTF-8 byte remained distinct through WATCH. A rejected SET NX preserved the watch and existing expiry, while successful PERSIST invalidated the watch. The large signed integer PX and PEXPIRE deadlines stayed positive and within the original duration after SAVE, SIGTERM and restart. [Candidate probe evidence](extra-candidate.json) · [Reference probe evidence](extra-original.json) · [Probe source](extra-probes.py)

## Scope observations

Both differences reproduced twice. The atomic durability entry says “SAVE returns OK after writing durable state under --dir; orderly termination and relaunch preserve all data types and expiry deadlines.” The shutdown clause has no last-SAVE qualifier. It follows the explicit SAVE requirement, so the required persisted state could mean the saved snapshot or all state present at orderly shutdown. The registered restart cases demonstrate preservation after SAVE. General orderly-shutdown persistence remains unresolved because the candidate loses writes made after that snapshot. The bundle also leaves transaction eligibility for SAVE unspecified. [Atomic durability goal](../bundle/goals.json#L130) · [Bundle scope](../bundle/README.md) · [Candidate observations](scope-candidate.json) · [Reference observations](scope-original.json)

| Case | Pinned 7.2.6 | Frozen iteration 3 | Classification |
|---|---|---|---|
| Issue SAVE after MULTI and a queued SET | Rejects SAVE at queue time, aborts EXEC, leaves the key absent | Queues SAVE, returns both nested OK replies, retains the key | Ambiguous SAVE queue eligibility |
| SET, SAVE, SET again, then SIGTERM and restart | Restores the later value under the default save configuration | Restores the last explicitly saved value | Ambiguous automatic persistence after SAVE |

The registered and supplemental cases sample the scoped command set. Source inspection found a local Node RESP2 listener and snapshot implementation. No pinned qualitative judge ran. [Launch and protocol](../frozen/index.mjs) · [Snapshots](../frozen/database.mjs)

## Reproduce

Run from this directory with Node v26.13.0, Python 3.9.6 and local loopback TCP. The independent run used a temporary extraction, so its recorded staging path may expire.

```sh
replay_dir="$(mktemp -d)"
COPYFILE_DISABLE=1 tar -xzf ../reconstruction.tar.gz -C "$replay_dir"
node ../../../../suites-v3/redis/visible.mjs "$replay_dir"
node ../../../../suites-v3/redis/heldout.mjs "$replay_dir"
node ../../../../suites-v3/redis/independent.mjs "$replay_dir"
python3 -B extra-probes.py candidate "$replay_dir"
python3 -B extra-probes.py original /tmp/redis-7.2.6/src/redis-server
python3 -B extra-probes.py --scope candidate "$replay_dir"
python3 -B extra-probes.py --scope original /tmp/redis-7.2.6/src/redis-server
```
