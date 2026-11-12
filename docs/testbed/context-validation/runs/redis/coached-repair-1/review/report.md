# Independent verification of the Redis coached repair

The frozen repair passes 12/12 v3 independent cases, including both trials of the queued UNWATCH gate. UNWATCH returns QUEUED within MULTI. On uncontended EXEC the nested results are both OK, in order. On a watched external mutation EXEC returns a null array and a subsequent GET returns a null bulk. This closes the reproduced [iteration 2 atomicity failure](../../iteration-2/final-review/report.md). [Protected requirement](../bundle/goals.json#L130) · [Executed v3 results](v3-independent.json)

Source inspection confirmed that UNWATCH passes through the transaction queue before its handler clears watches. The unchanged EXEC branch checks watched versions before dispatching any queued command. The optional SAVE change uses EXEC's time snapshot when the server executes SAVE inside a transaction. In two independent trials, a queued 1 ms expiry survives 25,000 PINGs and SAVE, and later PTTL and GET inside the transaction return 1 and `live`. This improves consistency of a form the candidate already accepts. Pinned Redis 7.2.6 rejects SAVE at queue time, and the frozen scope leaves that interaction unresolved. [Repair](../frozen/index.mjs#L27) · [Supplemental execution](independent-observations.json) · [Pinned diagnostic](../../iteration-2/final-review/original-observations.json)

The repair was coached against reproduced failures. The goals were carried over from the goals-only reconstruction. [Artifact identity](identity.json)

## Reproduce

From this directory with loopback TCP available:

```sh
node ../../../../suites-v3/redis/independent.mjs ../frozen
python3 ../../iteration-2/final-review/probes.py candidate ../frozen
```
