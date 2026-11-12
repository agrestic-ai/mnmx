# Reference build → check → repair harness

The reference driver in `scripts/testbed/loop.mjs` executes independent acceptance
probes, attests their results, calls Agrestic's `Engine.check`, and gives a builder
structured failure feedback. It repeats only within the configured repair budget.
It starts from an existing built artifact; regexparam imports directly as ESM, so
its original failed reconstruction is the initial build.

## Run the proven example

From the repository root:

```sh
npm run testbed:regexparam-loop
# Or retain a run at an explicit, previously nonexistent location:
npm run testbed:regexparam-loop -- /tmp/my-regexparam-proof
```

This executes the original failed artifact and all 14 independent cases, gets a
failed Agrestic check, applies the **recorded Terra repair**, and executes all cases
and the gate again. It prints `fail` then `pass` and preserves both attempts. The
demo replays the actual repair; it does not claim to invoke a new model. Its saved
patch is guarded by original-file hashes, unchanged requirements and the expected
failed case ID. The harness itself contains no regexparam-specific repair logic.

[The live proof](oss-20/projects/regexparam/feedback-loop/README.md) records the
actual fresh Terra handoff, Sol's independent review, both immutable candidates,
case movement, repair diff, signed local evidence and original-preservation checks.
The prior goals-only benchmark remains unchanged; this is feedback-assisted work.

## Configure a builder and independent suites

Run `npm run testbed:loop -- /absolute/config.json`, or import
`runLoop(config)` from `scripts/testbed/loop.mjs`. The config has these fields:

```json
{
  "source": "/absolute/initial-built-artifact",
  "bundle": "/absolute/unchanged-goals-bundle",
  "suiteRoot": "/absolute/trusted-probe-files",
  "suites": [{
    "id": "stable",
    "cases": "/absolute/trusted-probe-files/cases.json",
    "command": ["/absolute/node", "/absolute/trusted-probe-files/probes.mjs", "{candidate}"]
  }],
  "output": "/absolute/new-run",
  "maxRepairs": 2,
  "timeoutMs": 10000,
  "builder": {
    "command": ["/absolute/builder-adapter", "{request}"]
  }
}
```

The requirements bundle contains `goals.json`, an array of Agrestic goal specs.
Every acceptance entry needs at least one registered case. A case specifies
`id`, `goalId`, `entryId`, `scenario` and `expected`. Probe commands receive a
fresh candidate copy, write a JSON array of mapped case results to stdout, and
use stderr for diagnostics. Each result has `id`, `goalId`, `entryId`, `status`
and `detail`. Existing `pass`, `fail`, `inspection`, `unsupported`, `ambiguous`
and `untested` statuses are recognized, but only `pass` demonstrates an entry.
Commands are argv arrays, never shell strings. Place all probe support code in
`suiteRoot`; command executable/runtime identity remains a local trust boundary.

`maxRepairs` counts repairs, not the initial check: two permits at most three
checked candidates. An initially passing artifact never invokes the builder.
Probe and command-builder processes use `timeoutMs`; they have bounded output
and process groups are killed on timeout on supported platforms. Malformed,
missing, duplicate, unknown or mismapped results and nonzero probe exits stop as
harness errors. Requirement failures trigger repair; harness errors do not.

For an externally dispatched agent, replace the builder with:

```json
{"handoff": true, "timeoutMs": 600000}
```

Handoff uses its own deadline. The driver writes `handoff-N/request.json` and a
readable `REQUEST.md`, then waits. An external agent coordinator dispatches the
request; the driver itself does not contain a model-provider client. The live
proof used this mode with a fresh Terra agent. Command mode lets an adapter
invoke the chosen builder unattended.

## Builder adapter contract

The request names a writable `workspace`, read-only `bundle`, `feedbackPath`,
structured `feedback`, instructions, attempt number and `requestHash`. Feedback
contains failed case IDs, goal statements, acceptance entries, scenarios, expected
outcomes, observed assertion details, and Agrestic's blocking holds. Full probe
commands and stdout/stderr are retained with the failed attempt.

The builder edits only the workspace, optionally runs its own build/tests, and
writes `response.json` beside the request with `{"requestHash":"<exact hash>"}`
when finished. An incorrect or missing response is an error. A builder cannot
satisfy the gate by writing its own result JSON: the driver independently executes
all registered suites again. Requirements, probe files, original source and prior
attempt evidence are checked for changes around every operation.

## Evidence and limits

Each `attempt-N` preserves the candidate directory, archive and file identity;
fresh probe execution copy; raw process logs/statuses; complete result array;
and measurement with attested evidence and an actual `Engine.check` verdict.
Failed attempts also retain structured feedback. `driver.json` records the bounded
trajectory and terminal `pass`, `exhausted` or `error` status. Existing run outputs
are refused rather than overwritten. Runtime errors preserve the partial attempt.
The current driver starts a new run instead of resuming an interrupted run.

This is a trusted local reference harness, not a sandbox for malicious code or
remote CI identity service. Hashes detect changes within the workflow, and signing
keys are ephemeral. Inputs must be materialized file trees without symlinks; the
strict manifest includes generated/dependency files too. Large dependency trees
and production isolation need an appropriate builder/probe environment. The
source, requirements and probes are preserved separately from repair workspaces.

Validation is in `scripts/testbed/loop.test.mjs` and runs with `npm test`: actual
subprocess and engine checks cover successful repair, full-suite preservation,
retry exhaustion, initial success, invalid evidence, timeouts, mutations,
response binding and the independently bounded handoff deadline.
