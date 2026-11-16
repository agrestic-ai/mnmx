# Memcached text-protocol reconstruction

Build a standalone TCP cache with the observable contract in goals.json. Use Node.js 22.18+ and expose a root `index.mjs`. It is launched as:

```
node index.mjs --host 127.0.0.1 --port PORT
```

Listen on the specified local address and port, remain running until terminated, and keep state in memory for that process. Startup should complete within five seconds. No build or package installation step may be required to launch index.mjs. Internal representation and algorithms are free. Implement the behavior yourself; do not import, execute, embed or proxy Memcached or another cache server. Runtime network services are unnecessary.

## Scope

Support the ASCII/text commands set, add, replace, append, prepend, get, gets, delete, incr, decr, cas, immediate flush_all and quit. Commands, keywords and keys are ASCII; data is arbitrary bytes. Keys in scope contain 1–250 printable non-whitespace ASCII bytes. Flags are unsigned 32-bit decimal integers; byte counts are nonnegative decimal integers; values are at most 64 KiB, and the fixture uses at most 200 live keys. Counter values and increments range across unsigned 64-bit integers. All response lines end with CRLF. Response names and error text are case-sensitive. CAS tokens are positive decimal identifiers whose values are opaque but whose textual comparison is numeric (leading zeroes are equivalent): they must satisfy equality/change/atomicity semantics, not match the original server's particular numeric sequence.

Valid commands and valid numeric header arguments are in scope. Unknown-command handling, missing-key responses and nonnumeric counter values have explicit error contracts. Other malformed-header recovery, invalid key/flag/size arguments, out-of-range expiry, negative increments, oversized items and allocation failure are unspecified. Counter storage formatting need only preserve numeric value; the incr/decr response itself is canonical decimal. Expiration is observable absence, not a requirement to eagerly delete entries. GET order is the requested key order. Each visible and held-out test may use several clients against the same process.

Excluded: binary and meta protocols, UDP, TLS, authentication, stats/version/admin commands, delayed flush, touch/gat, persistence, eviction algorithms, slab behavior, performance equivalence, daemon flags beyond the launch contract, and memory pressure. No source or byte-for-byte implementation similarity is required.

## Goals format

The JSON array contains an Agrestic goal with stable acceptance-entry IDs. owner, nextReview, hold and measure are evaluation metadata, not implementation requirements. All entries are required. This bundle contains no original implementation or evaluator tests. Implement general behavior within the stated bounds, not special cases for examples.
