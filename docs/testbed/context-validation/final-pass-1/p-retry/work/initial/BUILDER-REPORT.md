# Builder report

The scoped package uses native Node.js ESM and the Node timer APIs. The root module is directly importable and the package name resolves to the same module through the package exports field. There are no runtime dependencies.

## Behavioral coverage

| Goal | Behavioral test evidence |
| --- | --- |
| p-retry-success | Checks attempt one, the returned promise, and object identity after async fulfillment. |
| p-retry-retry | Checks consecutive attempts after synchronous and asynchronous failures. Verifies zero delay and correct counters across 1,050 failures with unlimited retries. |
| p-retry-exhaust | Checks all attempts, every failure context, and the last error's identity. |
| p-retry-zero | Checks the single attempt, its failure context, and that the retry policy is bypassed. |
| p-retry-abort-error | Checks both constructor inputs and rejection with the wrapped error by identity. |
| p-retry-hook | Uses deferred promises to verify hook and policy ordering. Checks the exact terminal TypeError context and that rejection waits for the hook. |
| p-retry-policy | Awaits a policy veto and checks the original rejection and absence of further calls. |
| p-retry-signal | Verifies pre-abort reason identity with no input call. Also exercises cancellation during a retry delay. |
| p-retry-validate | Rejects non-integer, negative and nonnumeric values before input. Checks omitted, undefined, null and unlimited counts. |
| p-retry-wrapper | Verifies the same receiver and arguments across two attempts, including argument identity. |
| p-retry-type-error | Checks the original TypeError is reported and rejected after one attempt, with no retry policy call. |

Separate tests check the default backoff factor, custom factor and cap, and elapsed time between attempts.

## Interpretations

- Failure accounting describes the attempt that just failed. The initial failure has consumed zero retries. Exhaustion and ordinary TypeErrors report a zero delay. A retryable failure reports its proposed delay, which a subsequent policy callback can veto.
- The failure hook runs before the retry policy. Exhaustion and ordinary TypeErrors still run the hook. An explicit AbortError thrown by input unwraps immediately. Callback exceptions propagate as supplied.
- Backoff starts at minTimeout, multiplies by factor for each retry already consumed, rounds to milliseconds and applies maxTimeout. A zero base stays zero at every retry count.
- In-flight cancellation is cooperative while user input or callbacks are pending. An abort interrupts a pending retry timer and prevents further attempts. The implementation checks for abort again when an awaited stage completes.

## Validation and scope

Run `npm test` to execute the 16 behavioral tests. All passed on Node v26.13.0. A direct import and syntax checks also passed. The Node 22 minimum was not separately exercised.

Behavior outside the supplied scope has no compatibility guarantee, including network TypeError detection, malformed values for backoff options, and deeply wrapped abort errors.
