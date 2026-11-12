# p-retry: scoped reconstruction requirements

Implement a Node.js ESM package for Node >=22, with package.json declaring type module and root index.js. No build step may be necessary to import index.js. Public surface: Default pRetry(input(attemptNumber), options?) returns Promise of first success. Named AbortError(error|string) and makeRetriable(fn,options). Scoped options: retries (default 10), minTimeout (default 1000), factor (default 2), maxTimeout (default Infinity), onFailedAttempt(context), shouldRetry(context), signal. context includes error, attemptNumber, retriesLeft, retriesConsumed, retryDelay.

Read every goals.json entry as an independently required observable contract. It is an array of Agrestic goal specs: id is stable identity, statement is intent, acceptance maps stable kebab-case entry IDs to observable requirements; owner is metadata, nextReview schedules review, hold.max=0 and measure.demonstrated=true request demonstrated acceptance. Consumers hydrate each object with the engine goal() factory; the package itself must not import Agrestic. Runtime dependencies are allowed when declared; no original source is supplied. Every listed goal and entry is required; excluded behavior is outside this reconstruction scope. APIs or options not listed are not required.

Excluded: shouldConsumeRetry, maxRetryTime, randomize, unref, network TypeError detection, exotic thrown values, deep AbortError wrapping, TypeScript declarations and exact stack traces.

Use behaviorally meaningful tests. Requirements specify public behavior and leave internal representation and algorithms free. Timing tests should use generous margins; deadlines describe scheduling intent, not hard realtime guarantees.
