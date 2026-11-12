# Independent frozen-candidate review: regexparam

Verdict: fail. Read the complete fixed README and goals before execution. No candidate, goals, registered probes, history, or sealed outputs were edited.

## Registered suites

Temporary clone: `/var/folders/wr/mkscfq015635wdwr808_7jvh0000gn/T/live-review-regexparam-46aqkqjm/candidate`. Exact argv and exit codes are in rerun.json. Stable: 10/11 pass. Extra: 3/3 pass. JSON stdout and stderr logs are retained separately. Suite process exit codes alone do not describe case verdicts; JSON case statuses were inspected.

## Actionable finding

Existing goal `regexparam-inject`, acceptance `inject-missing`. Classification: implementation defect.

Expected: inject('/a/:id/:opt?/*', {}) returns '/a/:id'.

Observed: Returns '/a/:id/' with an extra slash.

The empty final segment produced by an absent wildcard is retained by the final-position filter. Required :id should remain, while absent optional and wildcard segments disappear. This input has no repeated or trailing empty route segments; the README exclusion does not exclude removing missing dynamic segments.

Run the retained reproduction against any candidate directory:

```sh
node '/Users/kyle/Code/agrestic/docs/testbed/live-20/recovery-1/projects/regexparam/run/attempt-0/review/repro.mjs' /absolute/path/to/candidate
```

The complete actual input is in repro.mjs, captured output in repro.log, and the executed command in repro-command.json. The independent reproduction confirms the registered failure.

## Scope

No excluded or ambiguous behavior is added as a requirement. Passing mechanical cases are supporting evidence rather than a claim of exhaustive verification.
