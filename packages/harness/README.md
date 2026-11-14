# @agrestic/harness

A standalone, resumable build → check → review → repair runner. It launches
builders and reviewers automatically, freezes the requirements and checks,
preserves every candidate and agent execution, and measures held-out behavior
after the live repair sequence ends. No chat coordinator is required.

This package is separate from `@agrestic/engine`. The engine's `agrestic`
read/check/submit CLI operates a project-supplied engine; `agrestic-harness`
executes reconstruction work and independent checks. This runner calls
`Engine.check` with candidate-bound evidence. It does not merge or deploy a
candidate, or claim a passing finite suite establishes complete equivalence.

## Install locally

Requires Node.js 22.18+, `tar`, and an agent runtime. The Codex adapter requires
an installed, authenticated `codex` executable with access to the configured
models. The package is not claimed to be published to npm.

Build and pack from the Agrestic checkout:

```sh
npm ci
npm run build
mkdir -p /tmp/agrestic-packages
npm pack --ignore-scripts --pack-destination /tmp/agrestic-packages
npm pack ./packages/harness --ignore-scripts --pack-destination /tmp/agrestic-packages
```

Then install both actual generated tarballs from another project:

```sh
cd /path/to/your-project
npm install --save-dev /tmp/agrestic-packages/agrestic-engine-0.1.0.tgz /tmp/agrestic-packages/agrestic-harness-0.1.0.tgz
npx --no-install agrestic-harness --help
```

Use the filenames printed by `npm pack` if the versions differ. Installing both
tarballs supplies the engine dependency locally without assuming a registry
release. Once installed, the harness runs from the target project; it does not
import source files from the Agrestic checkout.

The shipped [regexparam example](examples/regexparam/README.md) includes a fixed
goals bundle, independent visible/held-out checks, a pinned original baseline,
and a preserved failed reconstruction for a live repair demonstration. From an
Agrestic checkout, `node scripts/harness-proof.mjs /tmp/new-regexparam-project`
packages, installs, and runs that example in a new external Git repository with
one command. The target directory must not already exist. Add `--repair` to
start from the preserved failure instead of a fresh build.

## Project configuration

Create a source-free `goals/` directory with `goals.json` and a README explaining
public interfaces, artifact entrypoints, runtime requirements, scope, and
exclusions. Keep the original source, tests, and evidence map outside the
builder bundle. Goals should describe observable functionality and contracts;
they should not dictate internal architecture unnecessarily.

`goals.json` is an array of Agrestic goal specifications. Every acceptance goal
needs entries in its `acceptance` object. Existing organizational-context bundles
may include `submission.json` with `version`, `contextParent`, and
`guidanceGoals`; guidance cannot hide measured requirements. The aggregate ID
`harness.aggregate` is reserved.

Save a JSON config such as `reconstruction/harness.json`:

```json
{
  "version": 1,
  "bundle": "./goals",
  "checks": {
    "root": "./checks",
    "visible": [{
      "id": "visible",
      "cases": "visible-cases.json",
      "command": ["{node}", "{checks}/visible.mjs", "{candidate}"]
    }],
    "heldout": [{
      "id": "heldout",
      "cases": "heldout-cases.json",
      "command": ["{node}", "{checks}/heldout.mjs", "{candidate}"]
    }]
  },
  "agents": {
    "builder": {"type": "codex", "model": "gpt-6.1-terra"},
    "reviewer": {"type": "codex", "model": "gpt-6.1-sol"}
  },
  "maxRepairs": 2,
  "agentTimeoutMs": 1200000,
  "checkTimeoutMs": 30000
}
```

`bundle`, `checks.root`, and optional `source` paths resolve relative to the
config file. Registry `cases` paths resolve inside `checks.root`. Command
arguments are argv arrays, not shell strings. Check substitutions are `{node}`,
`{checks}`, and `{candidate}`. Use an executable on PATH or an absolute executable
path; arbitrary command arguments are not automatically resolved relative to
the config. Inputs must be materialized directory trees without symlinks.

Without `source`, the first builder starts with an empty artifact directory.
Set `"source": "./failed-artifact"` to check and review an existing artifact
first, then request live repairs if needed. That mode is a repair experiment,
not a fresh goals-only reconstruction. `maxRepairs: 2` permits up to three
completed candidate attempts. Provider retries within an interrupted stage are
preserved as separate executions, not silently counted as new candidate repairs.

Visible suites are required. Held-out suites are optional, but each configured
split must cover every acceptance entry. Suite IDs and all case IDs must be
unique, including across the two splits. Register cases as a JSON array:

```json
[{
  "id": "C01",
  "goalId": "route.parse",
  "entryId": "optional",
  "scenario": "The final optional parameter is absent.",
  "expected": "The route still matches."
}]
```

Probe commands execute a fresh copy of the frozen candidate and print exactly
one JSON array to stdout. Put diagnostics on stderr. Each result must identify
its registered `id`, `goalId`, and `entryId`, and include `status` and a string
`detail`. Supported statuses are `pass`, `fail`, `inspection`, `unsupported`,
`ambiguous`, `untested`, and `infrastructure`; only `pass` demonstrates acceptance.
A nonzero probe exit, malformed result, or `infrastructure` row interrupts the
run instead of coaching a repair for a product defect. Probes must leave the
candidate unchanged; write temporary evaluation output outside its directory.
Validate both splits against the pinned original before starting a live run.

## Run and resume

From the target project:

```sh
npx --no-install agrestic-harness run reconstruction/harness.json --output reconstruction/runs/first
npx --no-install agrestic-harness status reconstruction/runs/first
npx --no-install agrestic-harness resume reconstruction/runs/first
npx --no-install agrestic-harness report reconstruction/runs/first
```

The output path resolves from the current working directory and must be new.
`run` dispatches agents, evaluates visible checks, obtains an independent review,
and repeats within the repair budget. Repairs receive visible failure details
and scoped review findings. Held-out checks run against every preserved attempt
only after the live sequence terminates; held-out results never enter feedback.
Final acceptance requires the final candidate's visible checks, review, and any
configured held-out checks to pass.

`resume` verifies inputs and completed evidence, reuses completed stages, and
starts a new execution for an incomplete stage. Failed and interrupted execution
directories remain preserved. A still-running previous child process or another
active runner prevents a competing resume. Do not edit state files or remove a
lock to bypass those checks. An interruption during a model call can require a
new billable call; the runtime does not claim exactly-once provider execution.

Keep the original config, goals, checks, optional source tree, installed harness,
and engine bytes unchanged and available at their recorded paths. Changing these
inputs or upgrading the runtime requires a new run. Runs are resumable in their
original environment, not relocatable state bundles. `status` shows the last
saved status; `report` verifies evidence and derives attempt results and
same-case repair/regression transitions.

Commands emit JSON. Exit codes are `0` for an accepted run or status/help, `1`
for a report/run that is not accepted, and `2` for configuration or execution
errors. An error preserves evidence for investigation and possible resume.

## Automatic agent adapters

The built-in Codex adapter launches a fresh `codex exec` session for every build,
repair, or review, with a structured response schema. Set `executable` to an
absolute path if `codex` is not on PATH. Model names are configuration values;
use models your account supports. The harness retains provider output and
requested model/session provenance instead of trusting a self-reported model
field as proof.

To integrate another runtime, configure either role as:

```json
{"type": "command", "command": ["/absolute/my-agent-adapter", "{request}"]}
```

The command receives a request JSON path. Available substitutions are `{request}`,
`{response}`, `{workspace}`, `{bundle}`, and `{node}`. The adapter must implement
a fresh independent session, perform the task, write valid JSON at the request's
`responsePath`, and exit successfully. Build/repair requests include `kind`,
`attempt`, writable `workspace`, fixed `bundle`, `requestHash`, and repair
`feedback` when applicable. Review requests also include `candidate` and visible
`results`. The reviewer must leave the candidate unchanged.

Build or repair response:

```json
{"requestHash": "EXACT_HASH_FROM_REQUEST", "summary": "Implemented and checked the scoped behavior."}
```

Passing review response:

```json
{"requestHash": "EXACT_HASH_FROM_REQUEST", "summary": "Scoped behavior checked.", "verdict": "pass", "findings": []}
```

A failing review uses `"verdict": "fail"` with one or more findings, each having
`goalId`, `entryId`, `requirementQuote`, `expected`, `observed`, and
`scopeJustification`. `requirementQuote` must be an exact nonempty substring of
that acceptance entry. Explain why the behavior falls within scope. Review
summaries and findings are retained with raw process output; an observation
outside the goals is not an actionable failure. Do not fabricate live output by
returning a recorded response.

## Preserved evidence and isolation

Run directories retain frozen input manifests, per-attempt candidate directories
and archives, agent requests/responses, exact process invocations, stdout/stderr,
exit status, visible and held-out results, local signed measurements, and hashes
for completed stages. Failed executions and partial work remain alongside later
retries. Resume and report verify recorded identities before using evidence.
The engine uses local ephemeral signing identities; this is not a production
remote attestation service or an authorization to land work.

This is trusted local execution. Builders are instructed to read only their
bundle and artifact; reviewers receive separate sessions; held-out results are
withheld from their prompts. This does not enforce filesystem read isolation.
Codex sandbox settings constrain writes, while generic command adapters and
probe commands run with the invoking user's permissions. For strict secrecy or
untrusted code, provide an isolated execution environment that exposes only the
intended inputs. Hash checks detect workflow changes; they do not make a hostile
local process safe or guarantee independence from information it can read.
