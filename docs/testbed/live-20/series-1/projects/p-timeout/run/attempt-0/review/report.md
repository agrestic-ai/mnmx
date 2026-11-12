# Independent review: p-timeout attempt 0

Verdict: pass. No reproduced scoped acceptance violation.

## Scope and inspection

Read the entire fixed README (including exclusions) and goals.json before inspecting candidate index.js and package.json. Reviewed validation, fulfillment/rejection, deadlines, message variants, fallback adoption, clearing, abort, cancellation, Infinity and custom timer routing. Throwing cleanup functions and hostile thenables are excluded. Package declares ESM, root index.js exports and Node >=22, with no build step or dependencies.

## Mechanical evidence

Independently ran all 2 registered suite commands from measurement.evidenceIdentity.suiteCommands using a fresh temporary candidate copy recorded in fresh-copy.json. All 15 cases passed. registered-results.json records argv and exit codes; stable.stdout.json and extra.stdout.json retain parsed results; corresponding .log files retain stdout/stderr.

## Additional review probes

edge-probes.mjs contains two additional public behavior probes; both passed. edge-results.json and edge-stderr.log retain results. These probes and direct implementation inspection support review judgment independently of the original mechanical measurement.

## Acceptance reviewed

- p-timeout-resolve / resolve: Input fulfillment before timeout returns its value.
- p-timeout-reject / reject: Input rejection before timeout retains the original error.
- p-timeout-timeout / timeout: An unsettled promise rejects TimeoutError after the deadline.
- p-timeout-message / message: String messages customize TimeoutError; Error messages reject with that same Error.
- p-timeout-silent / silent: message false resolves undefined on timeout.
- p-timeout-fallback / fallback: A timeout adopts fallback return value or rejection.
- p-timeout-validate / validate: Zero, negative, NaN or string milliseconds reject TypeError.
- p-timeout-clear / clear: clear disables the timeout while allowing later input settlement.
- p-timeout-abort / abort: Aborting rejects with signal reason; already aborted signals take precedence.
- p-timeout-cancel / cancel: Timing out calls an input cancel method.
- p-timeout-infinity / infinity: Infinity disables the timer and adopts the input.

## Judgment

All fixed acceptance entries reviewed. No actionable findings. Excluded advanced behaviors and unspecified scheduling choices were not treated as failures. Evidence demonstrates the exercised public behavior; it is not a claim of exhaustive upstream compatibility.
