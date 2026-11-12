# Independent evaluation plan

Written from the iteration-2 bundle and acceptance cases before reading frozen source or builder reports.

Run the unchanged stable evaluator and every iteration-1 independent probe on the frozen build and frozen original, preserving IDs and recording exact commands and plain result arrays. Re-run every non-pass before judging it against the contract. Compare only matching IDs. Review implementation quality separately from functional results; no pinned judge is run. Keep frozen inputs, suites, and engine immutable.

- C01: p-retry-success/success: The first successful result returns unchanged and attempts start at 1.
- C02: p-retry-retry/retry: retries N permits N additional calls; attempts are numbered consecutively.
- C03: p-retry-exhaust/exhaust: Exhaustion rejects with the last original error after retries+1 attempts.
- C04: p-retry-zero/zero: Zero retries executes once and reports failure without retry.
- C05: p-retry-abort-error/abort-error: Throwing AbortError stops retrying and rejects with its wrapped original Error.
- C06: p-retry-hook/hook: onFailedAttempt receives failure context and is awaited before the next attempt.
- C07: p-retry-policy/policy: shouldRetry false stops further attempts and retains the original error.
- C08: p-retry-signal/signal: Already aborted signal rejects its reason without calling input.
- C09: p-retry-validate/validate: Invalid retries reject TypeError before calling input.
- C10: p-retry-wrapper/wrapper: makeRetriable preserves arguments and receiver for every attempt.
- C11: p-retry-type-error/type-error: Ordinary non-network TypeError is not retried.
- C12: p-retry-retry/retry: Backoff delay postpones a retry; minTimeout controls first delay.

Scope requirements:
- p-retry-success: The first successful result returns unchanged and attempts start at 1.
- p-retry-retry: retries N permits N additional calls; attempts are numbered consecutively.
- p-retry-exhaust: Exhaustion rejects with the last original error after retries+1 attempts.
- p-retry-zero: Zero retries executes once and reports failure without retry.
- p-retry-abort-error: Throwing AbortError stops retrying and rejects with its wrapped original Error.
- p-retry-hook: onFailedAttempt receives failure context and is awaited before the next attempt.
- p-retry-policy: shouldRetry false stops further attempts and retains the original error.
- p-retry-signal: Already aborted signal rejects its reason without calling input.
- p-retry-validate: Invalid retries reject TypeError before calling input.
- p-retry-wrapper: makeRetriable preserves arguments and receiver for every attempt.
- p-retry-type-error: Ordinary non-network TypeError is not retried.

Also run newly clarified null retry option defaults as a new extra case; do not retrospectively classify cycle 1 ambiguity as failure.
