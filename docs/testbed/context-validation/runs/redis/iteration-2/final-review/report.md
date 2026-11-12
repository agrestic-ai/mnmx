# Redis iteration 2 final review

The frozen reconstruction passes all 48 v2 cases, including the 11 independent rows. The v2 regression cases confirm exact large PX/PEXPIRE durations and a stable logical time within EXEC. The pinned Redis 7.2.6 baseline passes the same 48 cases. The frozen payload and bundle match their manifests. [Suite coverage](../../../../suites-v2/redis/coverage.md) · [Frozen suite results](../check/attempt-0/results.json) · [Identity](identity.json)

## Transaction abort failure

On client A, run `WATCH key`, `MULTI`, `UNWATCH`, and `SET result committed`. On client B, run `SET key changed`. Then on A, run `EXEC` and `GET result`.

- Pinned Redis queues UNWATCH, returns a null array from EXEC, and returns a null bulk for GET.
- The frozen candidate returns OK to UNWATCH immediately, returns an array containing OK from EXEC, and returns `committed` from GET.

The candidate clears the watch before checking the transaction queue. The protected entry says MULTI queues commands and mutation of a watched key causes a null-array EXEC. The violation reproduced twice per target. An uncontended probe also reproduced omission of the nested UNWATCH result in EXEC. The v3 gate covers both cases. [Goal](../bundle/goals.json#L130) · [Frozen command ordering](../frozen/index.mjs#L27) · [V3 coverage](../../../../suites-v3/redis/coverage.md) · [Frozen gate results](v3-independent-frozen.json)

## Additional observations

- Mutation by the watching client before MULTI also causes EXEC to abort on both targets. Both preserve the already committed value.
- A queued SAVE is a scope question. Pinned Redis rejects SAVE when it is issued inside MULTI and later returns EXECABORT. The frozen candidate queues SAVE, then executes it successfully. In a transaction that sets a 1 ms expiry and executes 25,000 PINGs before SAVE, the candidate SAVE removes the key using wall-clock time, so the remaining PTTL and GET observe it missing. The goal specifies SAVE and the logical time of valid EXEC commands but does not define which commands Redis rejects at queue time. The bundle excludes queue-time syntax errors and unsupported command error details beyond the specified forms. This diagnostic stays outside the v3 gate.

The case set covers all eight protected entries, including binary RESP2, integer precision, wrong-type and failed-condition state, aggregate lifecycle, expiry, concurrency across clients and SAVE/restart. Coverage remains sampled. The signed absolute deadline overflow diagnostics from iteration 1 remain outside the clarified examples. Source inspection confirmed the server uses Node built-ins for its local protocol and persistence. No pinned qualitative judge ran.

## Reproduce

From this directory, allow loopback TCP and use Node v26.13.0 and Python 3.9.6. The runner uses two fresh process/data-directory trials per case. The original binary matched the v3 provenance SHA-256.

```sh
python3 probes.py candidate ../frozen
python3 probes.py original /tmp/redis-7.2.6/src/redis-server
node ../../../../suites-v3/redis/independent.mjs ../frozen
REDIS_ORIGINAL=/tmp/redis-7.2.6/src/redis-server node ../../../../suites-v3/redis/independent.mjs
```

[Candidate observations](candidate-observations.json) · [Original observations](original-observations.json) · [V3 baseline results](../../../../suites-v3/redis/baseline-results.json)
