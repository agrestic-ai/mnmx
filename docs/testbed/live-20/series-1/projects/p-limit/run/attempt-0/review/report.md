# Independent review: p-limit attempt 0

Verdict: pass. No reproduced scoped acceptance violation.

## Scope and inspection

Read the entire fixed README (including exclusions) and goals.json before inspecting candidate index.js and package.json. Reviewed queue bounds, slot release, argument/result adoption, counts, concurrency resizing, ordered map, clearing and independent wrappers. Exact microtask timing is unspecified; default clear leaves queued promises unresolved as explicitly excluded. Package declares ESM, root index.js exports and Node >=22, with no build step or dependencies.

## Mechanical evidence

Independently ran all 2 registered suite commands from measurement.evidenceIdentity.suiteCommands using a fresh temporary candidate copy recorded in fresh-copy.json. All 13 cases passed. registered-results.json records argv and exit codes; stable.stdout.json and extra.stdout.json retain parsed results; corresponding .log files retain stdout/stderr.

## Additional review probes

edge-probes.mjs contains two additional public behavior probes; both passed. edge-results.json and edge-stderr.log retain results. These probes and direct implementation inspection support review judgment independently of the original mechanical measurement.

## Acceptance reviewed

- p-limit-validate / validate: Concurrency must be a positive integer or Infinity; invalid values throw TypeError.
- p-limit-arguments / arguments: limit forwards arguments and adopts synchronous or asynchronous results.
- p-limit-bound / bound: At most concurrency tasks run simultaneously; queued tasks all eventually run.
- p-limit-failure / failure: A synchronous throw rejects its task while subsequent queued work still runs.
- p-limit-counts / counts: Counts expose active and queued work and return to zero after completion.
- p-limit-resize / resize: Raising concurrency starts waiting work without cancelling running work; invalid assignment throws.
- p-limit-map / map: map preserves iterable order and supplies value and sequential index; empty input returns [].
- p-limit-clear / clear: With rejectOnClear true queued promises reject with AbortError, running work completes.
- p-limit-wrapper / wrapper: limitFunction forwards arguments and enforces its own concurrency.

## Judgment

All fixed acceptance entries reviewed. No actionable findings. Excluded advanced behaviors and unspecified scheduling choices were not treated as failures. Evidence demonstrates the exercised public behavior; it is not a claim of exhaustive upstream compatibility.
