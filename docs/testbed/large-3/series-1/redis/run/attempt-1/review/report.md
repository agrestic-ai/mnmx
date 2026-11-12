# Independent review: fail

Read every fixed bundle file before candidate inspection and wrote plan.md first. Visible mechanical results all pass. Independent probe.mjs compares fresh isolated servers using the pinned Redis 7.2.6 adapter. Full command/reply transcripts are in evidence.json (bulk replies encoded as hex).

One scoped defect: LRANGE accepts invalid index representations and indices outside signed 64-bit range. With list [a,b,c], LRANGE list 00 -1 and LRANGE list -0 -1 return all three items; Redis returns ERR value is not an integer or out of range. LRANGE list 9223372036854775808 -1 returns an empty array, and LRANGE list -9223372036854775809 -1 returns all three items, while Redis errors for each. Evidence transcript steps 41–44 (zero-based). This is an argument-value parsing defect in the explicitly supported LRANGE form, not a queue-time syntax error or unsupported command. Exact error wording is not the blocking distinction; returning successful data instead of rejecting invalid indices is.

Regression probes match original for repeated WATCH after external mutation, UNWATCH queued inside MULTI with and without conflict, clearing watches after EXEC, expiry invalidating a watched key, binary hash keys/fields/values, nonmutating HDEL on watched keys, and execution continuing after INCR overflow while preserving the original integer value.
