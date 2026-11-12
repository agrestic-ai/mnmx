# Feature inventory

Scope is an intentional practical core, not full package compatibility.

Included public API: Default pRetry(input(attemptNumber), options?) returns Promise of first success. Named AbortError(error|string) and makeRetriable(fn,options). Scoped options: retries (default 10), minTimeout (default 1000), factor (default 2), maxTimeout (default Infinity), onFailedAttempt(context), shouldRetry(context), signal. context includes error, attemptNumber, retriesLeft, retriesConsumed, retryDelay.

Included contracts:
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

Excluded: shouldConsumeRetry, maxRetryTime, randomize, unref, network TypeError detection, exotic thrown values, deep AbortError wrapping, TypeScript declarations and exact stack traces.

No unresolved scope conflicts. Original code may support additional named exports; those are explicitly outside scope. Full upstream test suites and TypeScript compilation were inspected but not executed.
