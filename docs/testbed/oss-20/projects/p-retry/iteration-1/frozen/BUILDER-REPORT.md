# Builder report

Failure context counts retries consumed before the current failure; delay is capped exponential backoff. Ordinary TypeError is treated as non-retriable; network detection is excluded.

Checks: `node --test` in this output directory. See the test suite for behavioral coverage.

Limitations: Only the scoped requirements are implemented; explicitly excluded behavior is not guaranteed.
