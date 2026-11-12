# Null retries boundary

Command: import original index.js from the baseline path in commands.log and call pRetry(() => ++calls, {retries: value}) for null, true, NaN, -Infinity, Infinity, false.

Original observed: null accepted with one call; true, NaN, -Infinity, false reject TypeError with zero calls; Infinity accepted with one call. Candidate rejects null. Original index.js uses options.retries ??= 10 before validation. The initial exploratory case grouped null with invalid values and failed on original; the final gated E03 removes null. ambiguity-results.json retains this observation. Do not classify E03 as an original defect or impose its null expectation. Next-cycle clarification explicitly requires the original default behavior.
