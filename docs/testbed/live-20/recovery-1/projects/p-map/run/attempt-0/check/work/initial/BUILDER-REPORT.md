# Builder report

Iterator advancement is serialized while mapper work runs concurrently. Failures are aggregated in input order. Abort during execution is also supported.

Checks: `node --test` in this output directory. See the test suite for behavioral coverage.

Limitations: Only the scoped requirements are implemented; explicitly excluded behavior is not guaranteed.
