# Builder report

Implemented the scoped Node ESM retry API with no dependencies. The failure hook runs for each ordinary failure, including exhaustion, before retry policy evaluation. Context counts retries already consumed before the current failure; retryDelay is the calculated exponential delay capped by maxTimeout. AbortError wraps a string in a new Error. Ordinary TypeError and AbortError bypass failure hooks. Active signals interrupt retry waits; an in-flight input or hook is not forcibly interrupted.

Validation: `npm test --prefix /var/folders/wr/mkscfq015635wdwr808_7jvh0000gn/T/agrestic-oss-b0uKkD/output` passed 3 tests, 0 failures. Tests cover successful values, attempts, contexts, exhaustion, hooks, policy, validation, signals, abort errors, TypeError and wrapper receiver/arguments.

Excluded requirements such as network TypeError detection and exotic thrown values are not implemented. Timing and option validation beyond the stated retries contract are not specified or comprehensively tested.
