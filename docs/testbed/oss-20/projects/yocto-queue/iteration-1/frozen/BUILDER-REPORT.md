# Builder report

The queue uses an array with a head offset; emptying resets storage. Partial draining removes only values requested by the iterator.

Checks: `node --test` in this output directory. See the test suite for behavioral coverage.

Limitations: Only the scoped requirements are implemented; explicitly excluded behavior is not guaranteed.
