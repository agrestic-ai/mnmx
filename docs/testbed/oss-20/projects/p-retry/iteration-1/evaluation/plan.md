# Independent evaluation plan

Written before inspecting frozen source or builder report. Inputs: iteration goals and acceptance cases only.

Run the preserved stable evaluator against frozen candidate and independently extracted original; inspect every mapped status. Add at least three independently designed edge/negative cases within stated goals, run against both, and distinguish clear requirement failures from baseline defects and unstated compatibility expectations. Do not assess source similarity.

## Requirement scope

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

## Stable cases

- C01: The first successful result returns unchanged and attempts start at 1.
- C02: retries N permits N additional calls; attempts are numbered consecutively.
- C03: Exhaustion rejects with the last original error after retries+1 attempts.
- C04: Zero retries executes once and reports failure without retry.
- C05: Throwing AbortError stops retrying and rejects with its wrapped original Error.
- C06: onFailedAttempt receives failure context and is awaited before the next attempt.
- C07: shouldRetry false stops further attempts and retains the original error.
- C08: Already aborted signal rejects its reason without calling input.
- C09: Invalid retries reject TypeError before calling input.
- C10: makeRetriable preserves arguments and receiver for every attempt.
- C11: Ordinary non-network TypeError is not retried.
- C12: Backoff delay postpones a retry; minTimeout controls first delay.

## Additional coverage

Exercise boundary values, asynchronous failures, repeated reuse, and identity preservation where applicable. Gate only stated requirements; document implementation quality separately. Preserve frozen artifacts and suite.
