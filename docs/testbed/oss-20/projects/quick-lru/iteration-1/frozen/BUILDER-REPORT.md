# Builder report

Implemented a strict LRU policy, which satisfies the permitted capacity and ordering scope. TTL is checked lazily on access and iteration; expiresIn reports zero for expired entries without removal.

Checks: `node --test` in this output directory. See the test suite for behavioral coverage.

Limitations: Only the scoped requirements are implemented; explicitly excluded behavior is not guaranteed.
