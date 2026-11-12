# Independent review: p-retry attempt 0

Verdict: pass. No reproduced scoped acceptance violation.

## Scope and inspection

Read the entire fixed README (including exclusions) and goals.json before inspecting candidate index.js and package.json. Reviewed retries validation/defaulting, consecutive attempts, success/error identity, AbortError, awaited hooks/policy, signal handling and receiver forwarding. Network TypeError detection and exotic thrown values are excluded. Package declares ESM, root index.js exports and Node >=22, with no build step or dependencies.

## Mechanical evidence

Independently ran all 2 registered suite commands from measurement.evidenceIdentity.suiteCommands using a fresh temporary candidate copy recorded in fresh-copy.json. All 17 cases passed. registered-results.json records argv and exit codes; stable.stdout.json and extra.stdout.json retain parsed results; corresponding .log files retain stdout/stderr.

## Additional review probes

edge-probes.mjs contains two additional public behavior probes; both passed. edge-results.json and edge-stderr.log retain results. These probes and direct implementation inspection support review judgment independently of the original mechanical measurement.

## Acceptance reviewed

- p-retry-success / success: The first successful result returns unchanged and attempts start at 1.
- p-retry-retry / retry: retries N permits N additional calls; attempts are numbered consecutively.
- p-retry-exhaust / exhaust: Exhaustion rejects with the last original error after retries+1 attempts.
- p-retry-zero / zero: Zero retries executes once and reports failure without retry.
- p-retry-abort-error / abort-error: Throwing AbortError stops retrying and rejects with its wrapped original Error.
- p-retry-hook / hook: onFailedAttempt receives failure context and is awaited before the next attempt.
- p-retry-policy / policy: shouldRetry false stops further attempts and retains the original error.
- p-retry-signal / signal: Already aborted signal rejects its reason without calling input.
- p-retry-validate / validate: Invalid retries reject TypeError before calling input.
- p-retry-wrapper / wrapper: makeRetriable preserves arguments and receiver for every attempt.
- p-retry-type-error / type-error: Ordinary non-network TypeError is not retried.

## Judgment

All fixed acceptance entries reviewed. No actionable findings. Excluded advanced behaviors and unspecified scheduling choices were not treated as failures. Evidence demonstrates the exercised public behavior; it is not a claim of exhaustive upstream compatibility.
