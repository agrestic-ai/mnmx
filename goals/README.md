# p-retry: scoped reconstruction requirements

Implement a Node.js ESM package for Node >=22, with package.json declaring type module and root index.js. No build step may be necessary to import index.js. Public surface: Default pRetry(input(attemptNumber), options?) returns Promise of first success. Named AbortError(error|string) and makeRetriable(fn,options). Scoped options: retries (default 10), minTimeout (default 1000), factor (default 2), maxTimeout (default Infinity), onFailedAttempt(context), shouldRetry(context), signal. context includes error, attemptNumber, retriesLeft, retriesConsumed, retryDelay. The retries option accepts nonnegative integers or Infinity; null or undefined selects the default of 10. Other types, NaN, negative values and finite fractions reject TypeError before input is called.

Read every goals.json entry as an independently required observable contract. It is an array of Agrestic goal specs: id is stable identity, statement is intent, acceptance maps stable kebab-case entry IDs to observable requirements; owner is metadata, nextReview schedules review, hold.max=0 and measure.demonstrated=true request demonstrated acceptance. Consumers hydrate each object with the engine goal() factory; the package itself must not import Agrestic. Runtime dependencies are allowed when declared; no original source is supplied. Every listed goal and entry is required; excluded behavior is outside this reconstruction scope. APIs or options not listed are not required.

Excluded: shouldConsumeRetry, maxRetryTime, randomize, unref, network TypeError detection, exotic thrown values, deep AbortError wrapping, TypeScript declarations and exact stack traces.

Use behaviorally meaningful tests. Requirements specify public behavior and leave internal representation and algorithms free. Timing tests should use generous margins; deadlines describe scheduling intent, not hard realtime guarantees.


## Inherited goal context (version 1)

The charter `p-retry.context.charter` adopts all 11 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `p-retry.context.implementation` tailor that priority group within its own scope. That child substitutes `p-retry.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Retry only under the stated policy, retaining error identity, attempt accounting and stop behavior.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.


## Boundary conformance examples

A terminal ordinary non-network TypeError still invokes and awaits onFailedAttempt once with the failure context before rejection; not retrying is distinct from skipping the callback.

With retries Infinity and minTimeout 0, retryDelay stays zero even after more than 1,024 consecutive immediate failures. An overflow in an intermediate backoff calculation must not turn a zero delay into NaN.

For a terminal ordinary TypeError on attempt 1 with retries 3 and minTimeout 1, the failure callback receives the original error, attemptNumber 1, retriesConsumed 0, retriesLeft 3, and retryDelay 0: no retry will be scheduled.
