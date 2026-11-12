# Redis iteration 1 independent review plan

Prepared from the frozen bundle and existing visible and heldout case registries, harnesses, coverage and pinned baseline before opening the candidate source or its report.

The launch contract is the documented Node foreground process over loopback with a caller-supplied private data directory and SIGTERM. The compatibility contract is the eight entries under goal `redis`. The inherited context preserves all eight obligations. Clarity is qualitative guidance. The review covers the listed commands and forms, documented failure semantics, RESP2 and absolute expiry deadlines. It keeps explicitly excluded features and out-of-scope forms outside acceptance.

| Entry | Suite coverage and planned independent checks |
|---|---|
| wire | The existing fragmentation client uses adjacent writes that can coalesce. Split requests with delays across headers, payload, trailing CRLF and adjacent commands. Verify exact wire tags, including null bulk and null array, nested EXEC replies, binary payloads and mixed-case commands. Existing cases exercise pinned redis-cli. |
| strings | Independently inspect wire integers across the full signed 64-bit range because the suite parser converts to Number. Test overflow and invalid input with unchanged value and expiry. Check MSET duplicate keys and replacement of TTLs, conditional SET with PX, and MGET nulls for wrong types. |
| keys | Cover expired and binary keys, duplicate DEL/EXISTS arguments and wrong-type errors without mutation across more than GET and HSET. |
| hashes | Check byte-distinct fields, binary values, empty fields, and replacement/deletion while an aggregate has a deadline. |
| lists | Verify binary and empty payloads, range extremes and empty results, and deletion of the last item. Counted pop forms are outside the stated return contract. |
| sets | Verify distinct non-UTF-8 members, byte-exact membership after persistence and deletion of the last member. |
| expiry | Check negative expiry, a valid large deadline, deadlines through in-place mutations and failed conditions, and elapsed downtime as distinct from time elapsed before shutdown. |
| atomic-durable | Test EXEC runtime errors and subsequent ordered results, cross-client observation before and during transactions, expiry invalidating a watch, no-op changes preserving a watch, watches clearing on DISCARD and EXEC, and byte-exact aggregate recovery after SAVE. Verify graceful SIGTERM separately from a restart helper that can use SIGKILL. |

Read the frozen check results and compare their stable case IDs with the fresh pinned 7.2.6 baseline. Use a small independent raw RESP2 client and fresh private directories for extra probes on the frozen launch surface and the pinned Redis binary. Run each suspicious case against both and reproduce discrepancies. Record exact expected and observed wire results, version, stable IDs and goal entries. Classify clear requirement failures, goal gaps or ambiguities, probe defects and original defects independently. Record important requirements the combined tests leave untested, and describe code-only findings as inspection. Keep review and temporary test files isolated from the frozen candidate and stable suite.
