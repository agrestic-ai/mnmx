# Builder report

Task slots are reserved immediately; invocation occurs in a microtask. Clearing without rejectOnClear drops queued tasks, leaving their promises pending as specified.

Checks: `node --test` in this output directory. See the test suite for behavioral coverage.

Limitations: Only the scoped requirements are implemented; explicitly excluded behavior is not guaranteed.
