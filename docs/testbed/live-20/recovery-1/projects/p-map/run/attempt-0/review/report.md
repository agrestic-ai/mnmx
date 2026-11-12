# Independent frozen-candidate review: p-map

Verdict: fail. Read the complete fixed README and goals before execution. No candidate, goals, registered probes, history, or sealed outputs were edited.

## Registered suites

Temporary clone: `/var/folders/wr/mkscfq015635wdwr808_7jvh0000gn/T/live-review-p-map-qyk2sqbl/candidate`. Exact argv and exit codes are in rerun.json. Stable: 11/11 pass. Extra: 2/3 pass. JSON stdout and stderr logs are retained separately. Suite process exit codes alone do not describe case verdicts; JSON case statuses were inspected.

## Actionable finding

Existing goal `p-map-aggregate`, acceptance `aggregate`. Classification: implementation defect.

Expected: Reject AggregateError with errors.length === 1 and errors[0] === undefined; mapper runs for the input item.

Observed: Fulfills with [] after visiting [1].

complete() filters errors by x !== undefined, dropping a valid undefined rejection reason. Undefined is a valid JavaScript rejection reason and aggregate requires containing failures; no requirement limits reasons to Error objects.

Run the retained reproduction against any candidate directory:

```sh
node '/Users/kyle/Code/agrestic/docs/testbed/live-20/recovery-1/projects/p-map/run/attempt-0/review/repro.mjs' /absolute/path/to/candidate
```

The complete actual input is in repro.mjs, captured output in repro.log, and the executed command in repro-command.json. The independent reproduction confirms the registered failure.

## Scope

No excluded or ambiguous behavior is added as a requirement. Passing mechanical cases are supporting evidence rather than a claim of exhaustive verification.
The registered C11 mid-flight abort scenario exceeds the acceptance entry’s explicit already-aborted scope; its passing result creates no additional requirement or finding.
