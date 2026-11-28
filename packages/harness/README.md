# @mnmx/harness

A standalone, resumable plan → build → check → review → repair runner. It launches
planners, builders, and reviewers automatically, freezes the requirements and checks,
preserves every candidate and agent execution, and measures held-out behavior
after the live repair sequence ends. No chat coordinator is required.

This package is separate from `@mnmx/engine`. The engine's `mnmx`
read/check/submit CLI operates a project-supplied engine; `mnmx-harness`
executes reconstruction work and independent checks. This runner calls
`Engine.check` with candidate-bound evidence. It does not merge or deploy a
candidate, or claim a passing finite suite establishes complete equivalence.


Agents can run `mnmx-harness --json run CONFIG --output DIR` to receive
one JSON object per stdout line as each stage starts. For JSON input, pipe
`{"args":["status","DIR"]}` to `mnmx-harness --json -` and close stdin.
The final `result` or `error` event includes the process exit code.

## Install locally

Requires Node.js 22.18+, `tar`, and an agent runtime. Install and authenticate the CLI for each
configured role (`codex`, `pi`, or `claude`) and select models that it can access. The package is not claimed to be published to npm.

Build and pack from the mnmx checkout:

```sh
npm ci
npm run build
mkdir -p /tmp/mnmx-packages
npm pack --ignore-scripts --pack-destination /tmp/mnmx-packages
npm pack ./packages/harness --ignore-scripts --pack-destination /tmp/mnmx-packages
```

Then install both actual generated tarballs from another project:

```sh
cd /path/to/your-project
npm install --save-dev /tmp/mnmx-packages/mnmx-engine-0.1.0.tgz /tmp/mnmx-packages/mnmx-harness-0.5.1.tgz
npx --no-install mnmx-harness --help
```

Use the filenames printed by `npm pack` if the versions differ. Installing both
tarballs supplies the engine dependency locally without assuming a registry
release. Once installed, the harness runs from the target project; it does not
import source files from the mnmx checkout.

The shipped [regexparam example](examples/regexparam/README.md) includes a fixed
goals bundle, independent visible/held-out checks, a pinned original baseline,
and a preserved failed reconstruction for a live repair demonstration. From an
mnmx checkout, `node scripts/harness-proof.mjs /tmp/new-regexparam-project`
packages, installs, and runs that example in a new external Git repository with
one command. The target directory must not already exist. Add `--repair` to
start from the preserved failure instead of a fresh build.

## Critique a project

Add an optional question to any goal, for example `"critique": "Where does setup leave a new contributor guessing? Trace one case and suggest how to verify a fix."` A goal with only a statement, owner, review trigger, and critique can participate.

Use a version 1 config with the goal bundle, project directory, and reviewer. Paths in the config resolve relative to the file.

```json
{
  "version": 1,
  "bundle": "./goals",
  "source": "./app",
  "agents": { "reviewer": { "type": "codex" } }
}
```

```sh
mnmx-harness critique config.json --budget 3
mnmx-harness critique config.json --goal onboarding --budget 1
```

The first command lets the reviewer choose from all goals with a critique question. The second investigates only `onboarding`. With a larger budget, automatic selection continues after the named goal. Each goal gets at most one investigation per run. The reviewer can end the run early when another investigation is unlikely to change the plan.

Each completed critique reports `usage.stages` and `usage.total`. For Codex these count input, cached input (already included in input), and output tokens across completed turns. Other adapters and stages without complete counters report `null`. A total requires counts for every stage.

A standalone caller can set `--plan-input-token-limit 100000`, or set `"planInputTokenLimit": 100000` in a recurring review profile. After investigation, the harness starts synthesis only if measured input across selection and investigation is below that threshold. Reserve room for synthesis when choosing the threshold. Investigation and synthesis can each consume more than the threshold. A deferred run returns `synthesis: "deferred"`, its reason, usage, and the completed reviews in `review.json`. It advances review history and ends there. A subsequent invocation starts a fresh review.

By default, every third completed automatic selection goes to the least recently reviewed remaining goal. Unreviewed goals come first, with ties ordered by goal ID. A manual review refreshes the goal’s history. Editing the goal’s statement, question, or acceptance entries makes it eligible as unreviewed. History lives in `.mnmx/critiques` under the project. Use `--history DIRECTORY` to share a dedicated history location across invocations for the same project.

The reviewer inspects a temporary snapshot of the working files. In Git projects these are tracked and unignored files, including local edits. In ordinary directories these are regular files. The snapshot skips symlinks, Git metadata, `node_modules`, `.mnmx`, and the selected history directory. The revision in each finding is a hash of the snapshot. Each finding cites an exact excerpt or a file digest and observation. The harness checks each citation against the snapshot. See [recurring reviews](#recurring-reviews) for criterion history and scope configuration.

The command prints one ordered plan and saves it as `plan.json` in the reported run directory. Each action names the goals it advances, the reason for its priority, a verification step, and any tradeoff. A run that finds no material gap returns an empty plan. The run retains its initial index, model requests, responses, and logs. Completed reviews remain in history if a later step fails.

You can reuse a reconstruction config and pass `--project DIRECTORY` to choose the files under review. A trusted JavaScript config can instead export a default object with `goals` (an array of constructed goals) or `engine` (a configured engine). Supplying an engine adds its stalled, drifting, overdue, and target-gap signals to the index. The command uses the configured reviewer adapter and defaults to Codex. A command adapter reads the stage-specific request and adjacent `response-schema.json`, then writes its reply to `responsePath`. The package also exports `critique(configFile, {goal, budget, project, history, planInputTokenLimit})`.

## Critique and implement for N turns

From the project directory, with the harness installed and Codex authenticated, run:

```sh
npx --no-install mnmx-harness loop --turns 5
```

Each turn reviews a fresh snapshot and lists suggested goal changes in `goalProposals`. With an active `goals.maintain`, the loop can accept one revision for that turn. Otherwise the builder takes the highest-priority implementation action under the current goals. A turn with only unaccepted suggestions has status `proposed`. A turn with neither implementation work nor suggestions has status `no-action`.

If the builder reports failed verification or the configured project check fails, the builder gets the failure evidence and up to two repair attempts on the same action and working tree. Verification runs again after each repair. A successful repair lets the next turn review the updated files. Set `--max-repairs N` or the config field `maxRepairs` to change the per-turn allowance. The CLI option takes precedence, and zero stops on the first failure. Exhausted repairs and verified implementations with no file changes stop the loop with exit code 1. Edits from a stopped turn stay available for inspection.

The working directory is the edit target. Use `--project DIRECTORY` to select another. The loop looks for `critique.config.mjs`, `critique.json`, `scripts/critique.config.mjs`, then `mnmx-harness.json` there, or you can pass a config path. With no config it uses `goals/goals.json` if present. With neither it starts with a built-in question about a gap between documented behavior, implementation, and tests.

`--turns` counts critique-and-implementation cycles. `--budget` controls how many goals each critique may investigate (default 3). `--goal ID` picks the first goal of the first turn. Review history and the every-third-selection rule carry forward. The JSON report lists each turn’s critique directory, selected action, verification outcome, and changed files. Reports live under `.mnmx/loops/`.

Use `agents.reviewer` and `agents.builder` to select adapters. Both default to Codex. Verification uses the builder’s reported checks. To also require an independently executed project command after the builder reports success, set `"loopCheck": ["npm", "test"]` in the config. Its output and exit status are saved under the turn’s `implementation/check/` directory. Repairs keep their own requests, responses, and check logs under `implementation/repair-1/`, `implementation/repair-2/`, and so on.

### Maintain the project's goals

Add the standard library maintenance goal alongside the goals you want the
critiquer to review. For example, a project with a `goals.mjs` array can use this
`critique.config.mjs` at its root.

```js
import {goal} from '@mnmx/engine';
import {maintainProjectGoals} from '@mnmx/engine/stdlib';
import projectGoals from './goals.mjs';

const owned = goal.with({owner: 'role:maintainer', nextReview: {on: 'project review'}});
export default {version: 1, source: '.', goals: [...projectGoals, owned(maintainProjectGoals())]};
```

Run `mnmx-harness critique critique.config.mjs --goal goals.maintain --budget 1`
to review the goal set. Keep goal sources in the project directory so the reviewer
can cite them. For example, the critiquer may suggest merging duplicate goals or
adding an acceptance entry for a documented recovery path. Each suggestion in
`goalProposals` includes its rationale and how to verify it. Standalone critique ends here.

Run `mnmx-harness loop --goal goals.maintain --budget 1 --turns 1` to let the
loop decide. The reviewer compares the proposals with the evidence and the other
available work. Its `goalDecision` records the reason for accepting one proposal
or deferring them all. An accepted revision goes to the builder with the affected
goal IDs. Before reporting an implementation as verified, the loop reloads the
goal graph and checks that precisely those definitions changed. Ordinary work
must preserve every definition. Later turns review the updated graph.

Custom reviewers should put goal changes in `goalProposals`. Use `plan` for independent work under the existing goals.
Both arrays use the same action fields. Actions attributed to `goals.maintain`
are always returned as proposals. For a `critique-goal-decision` request, return
a zero-based `proposalIndex`, the exact `affectedGoalIds`, and a `reason`.
Return `null` and an empty list of IDs to defer.

## Project configuration

Create a source-free `goals/` directory with `goals.json` and a README explaining
public interfaces, artifact entrypoints, runtime requirements, scope, and
exclusions. Keep the original source, tests, and evidence map outside the
builder bundle. Goals should describe observable functionality and contracts;
they should not dictate internal architecture unnecessarily.

`goals.json` is an array of mnmx goal specifications. Every acceptance goal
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
    "orchestrator": {"type": "codex", "model": "gpt-6.2-sol"},
    "builder": {"type": "codex", "model": "gpt-6.1-terra"},
    "reviewer": {"type": "codex", "model": "gpt-6.2-sol"}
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

Each Codex role uses the model shown above when its `model` is omitted. Before
each build or repair, the orchestrator reads the fixed goals and returns an
ordered plan. For repairs it also receives the previous candidate and eligible
repair feedback. The harness saves the plan for the implementation session,
then runs independent checks and review. Resume reuses a completed plan.

A built-in builder enables Sol 6.2 planning through Codex by default. When the
builder also uses Codex, the default orchestrator reuses its executable.
Set `agents.orchestrator` to configure its adapter or model, or to `false` to
skip planning for a direct build. Delegated builds require an orchestrator.
Command builders can configure one explicitly, and enabling delegation also
selects the default Codex orchestrator if none is specified.

Without `source`, the first builder starts with an empty artifact directory.
Set `"source": "./failed-artifact"` to check and review an existing artifact
first, then request live repairs if needed. That mode is a repair experiment,
not a fresh goals-only reconstruction. `maxRepairs: 2` permits up to three
completed candidate attempts. Provider retries within an interrupted stage are
preserved as separate executions, not silently counted as new candidate repairs.

### Builder subagents

With the default `agents.builder.subagents: false`, the implementor owns the
build and repair sessions. With `true`, the orchestrator receives the saved
plan, assigns artifact edits to implementor workers, checks their results and
directs any follow-up work before independent review. Set `subagentPrompt`
on the builder to give the orchestrator additional delegation instructions.

```json
{
  "agents": {
    "orchestrator": {"type": "codex", "model": "gpt-6.2-sol"},
    "builder": {
      "type": "codex", "model": "gpt-6.1-terra", "subagents": true,
      "subagentPrompt": "Assign each worker a distinct module and verify the integrated result."
    },
    "reviewer": {"type": "codex", "model": "gpt-6.2-sol"}
  }
}
```

For a shared CLI executable and an explicit implementor model, the orchestrator
spawns workers through that runtime. Codex uses a saved parent session and
fresh workers with the builder model override. Claude Code sets the subagent
model for its `Agent` tool. Pi supplies a workspace-local `implementor` profile
for the Pi `subagent` extension, which must be installed for native Pi delegation.

For different executables or runtimes, command adapters, or an unspecified
worker model, the harness launches each worker through the configured builder
adapter. The orchestrator receives a read-only `coordinate` request with the
plan, any repair feedback, and the history of assignments and worker summaries.
Its response contains `requestHash`, `summary`, and `nextTask`. A nonempty
`nextTask` launches a build or repair worker with that `assignment`. After
at least one worker returns, the orchestrator can finish with `nextTask: null`.
These turns share the stage’s `agentTimeoutMs` budget. Each has its own request,
response and provenance under the build execution directory.

### Repair strategy

`repairStrategy` defaults to `"targeted"`, preserving the existing repair guidance.
Set `"repairStrategy": "failure-class"` to ask each repair builder to identify
the underlying cause, audit related public behavior against cited acceptance
entries, make a general fix, and run earlier passing and self-authored sibling
checks. It requests an artifact `REPAIR-REPORT.md` recording scope, changes,
executed checks/results and limitations. The report is diagnostic evidence;
its existence or self-reported success does not change acceptance.

The strategy applies only to coached repair requests. Initial goals-only builds
and independent reviews receive no strategy instructions. It adds no original
source, withheld scenarios, or quarantined finding content to builder feedback.
Both built-in and command adapters receive the strategy and complete instructions
in the request bound by `requestHash`; provider provenance and the final report
record the selected strategy. `maxRepairs` and all acceptance checks are unchanged.
Only `targeted` and `failure-class` are accepted. Configuration is pinned: change
strategy in a new run, never inside an existing run. Continue old saved runs using
their recorded runtime package, without upgrading that package in place.

For a paired repair experiment, point two fresh configurations with different
strategies at the same preserved `source` artifact and use separate output paths.
This supplies a common starting failure; it does not turn coached repairs into
independent goals-only rebuilds or make self-authored checks authoritative.

### Deliver selected visible probes to repairs

`repairChecks` is an optional explicit allowlist of standalone visible probes:

```json
{
  "repairChecks": [{
    "id": "visible-regression-1",
    "goalId": "route.parse",
    "entryId": "optional",
    "file": "repair-probes/optional.mjs",
    "sha256": "<64 lowercase hexadecimal SHA-256 characters of exact file bytes>"
  }],
  "repairNetworkAccess": false
}
```

Each ID must already be registered in a visible suite with the same goal/entry
mapping. File paths resolve inside `checks.root`; escaping paths, unknown or
held-out IDs, duplicate IDs, extra fields and hash mismatches are rejected.
Only explicitly allowlisted source files are read into repair feedback. Both
passing and failing cases appear in `feedback.retainedChecks`, with exact source,
SHA-256, observed `status` and `failing` flag, alongside newly admitted probes.
IDs are deduplicated; conflicting source/mapping reuse is rejected. These should
be self-contained programs using the same `node PROBE.mjs TARGET_DIRECTORY`
public-interface contract as reviewer probes. The harness does not infer safe
imports or automatically expose neighboring files.

Harness 0.4.2 materializes all delivered `feedback.retainedChecks` sources
(both allowlisted visible seeds and admitted reviewer probes) as executable files
in a sibling `repair-checks/` directory outside the editable artifact. Each entry
keeps its inline `source` and adds `sha256`, absolute `path`, and a ready-to-run
`command` array: `[nodeExecutable, probePath, artifactDirectory]`. File names use
an index and source digest, never raw case IDs. `repairCheckManifest` records the
manifest path, digest, and complete directory identity; these fields and commands
are bound by the request hash. The manifest maps every executable to its case ID,
goal ID, entry ID, exact source hash, prior status and executable command. A builder
can read this one in-workspace manifest and loop over `checks[].command` without
copying inline programs or opening the request file outside its workspace.

Repair instructions explicitly request running these commands and reporting
actual results or execution failures. The harness verifies the entire check
directory after the agent returns and rejects additions, deletions or mutations
before accepting output. Failed executions and partial artifacts stay preserved;
resume creates a fresh execution and pristine check files. No materialized checks
are created for initial builds, reviews, or repairs with no retained checks.
Self-check execution remains a builder responsibility and does not substitute for
independent frozen-artifact acceptance. Changing or fabricating a self-check
report cannot turn a failed independent check into a pass.

Initial builders and reviewers receive no allowlisted source through this
option. Quarantined findings remain excluded. Configuration and authored probe
files are trusted input, not a hostile-code information-flow boundary: authors
must not put private scenarios into a file they explicitly allowlist. Exact hashes
bind the delivered source to the configured file bytes. Existing behavior is
unchanged when `repairChecks` is absent.

`repairNetworkAccess` defaults to `false` and must be boolean. Opting in adds
`-c sandbox_workspace_write.network_access=true` only to built-in Codex **repair**
invocations, enabling server/browser checks that need local sockets. This permits
broader network access, not only loopback. Initial builds and reviewer permission
settings are unchanged. Repair requests and provenance record the flag; command
adapters receive it as a request field but enforce their own execution policy.
Instruction-only read isolation remains unchanged. It adds no acceptance
requirements, does not expose withheld checks, and does not change the repair
budget. Use a new frozen run to change either option.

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
npx --no-install mnmx-harness run reconstruction/harness.json --output reconstruction/runs/first
npx --no-install mnmx-harness status reconstruction/runs/first
npx --no-install mnmx-harness resume reconstruction/runs/first
npx --no-install mnmx-harness report reconstruction/runs/first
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

The built-in Codex adapter launches a fresh `codex exec` session for every plan, build,
repair, or review, with a structured response schema. Set `executable` to an
absolute path if `codex` is not on PATH. Model names are configuration values;
use models your account supports. The harness retains provider output and
requested model/session provenance instead of trusting a self-reported model
field as proof.

Pi and Claude Code can run any role. For example, to keep Sol as orchestrator,
implement with Pi’s configured model, and review with Claude Sonnet, use this
`agents` section:

```json
{
  "agents": {
    "orchestrator": {"type": "codex", "model": "gpt-6.2-sol"},
    "builder": {"type": "pi"},
    "reviewer": {"type": "claude", "model": "sonnet"}
  }
}
```

Set `executable` to override the CLI path. Pi accepts a `provider/model` string.
Omitting `model` for Pi or Claude Code uses that CLI’s own default. Both start
a fresh print-mode session per stage. Pi returns a JSON reply on stdout. Claude
Code returns a structured result and session ID. mnmx validates the reply
and preserves raw output for inspection. [Pi CLI](https://docs.pi.dev/latest/cli)
and [Claude Code CLI](https://code.claude.com/docs/en/cli-reference).

Planners and ordinary reviewers get file-reading tools. Builders and probe-writing
reviewers also get editing tools and a shell. Pi runs with the invoking user’s
permissions. Claude Code runs unattended with writes preapproved for the artifact
or probes directory and uses its configured permissions for shell commands.
`repairNetworkAccess` controls the built-in Codex sandbox only.

To integrate another runtime, configure any role as:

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

A `plan` request supplies a read-only `workspace`, the goals `bundle`, and repair
`feedback` when applicable. Return a nonempty list of steps in execution order.
The builder receives that list as `request.plan`. The reviewer receives only
its usual review inputs.

```json
{"requestHash": "EXACT_HASH_FROM_REQUEST", "summary": "Plan for the scoped behavior.", "plan": ["Implement the required public interface.", "Check its documented failure cases."]}
```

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

## Persistent reviewer probes and quarantine

Opt into executable reviewer validation with a public-launchable pinned original:

```json
{
  "reviewerProbes": {
    "original": "./original-adapter",
    "timeoutMs": 60000,
    "repetitions": 2,
    "evidenceRetries": 2
  }
}
```

This extends the existing config. `original` is relative to its config file and
must be a materialized directory, with the same public entrypoint as a candidate.
The harness copies and hashes it, checks it remains unchanged, and supplies its
run-local path as `request.reference` only to reviewers. External binaries or
libraries used by an adapter still need their own provenance/environment pins.
Builders' initial requests remain goals-only.

In this mode a reviewer request also supplies a writable `request.probes`
directory and `persistentResults` from already admitted probes. Each finding
retains the existing goal ID, acceptance-entry ID, exact requirement quote,
expected/observed behavior and scope justification, and adds:

```json
{
  "classification": "explicit",
  "probe": "my-behavior.mjs"
}
```

`classification` is `explicit`, `ambiguous`, or `out-of-scope`. `probe` is a
relative `.mjs` filename under `request.probes`, or `null` when there is no
executable proposal. The file must be self-contained; relative helper files are
not copied. It receives a target directory as its first argument:

```sh
node my-behavior.mjs /absolute/target-directory
```

It exercises that target's public interface, writes scratch state outside the
target, and prints exactly one JSON object to stdout:

```json
{"status":"pass","detail":"Observed the required behavior"}
```

Allowed statuses are `pass`, `fail`, and `infrastructure`; diagnostic logs belong
on stderr. A nonzero exit, malformed JSON, or target/probe mutation is an invalid
probe, not a behavioral failure. General-purpose dependencies are allowed, but
probes must not import a target's tests or original implementation as an answer.
Every invocation uses a new copied target and preserves command/process/output
records. The harness executes the **same bytes** at least twice on each original
and candidate. Only stable original-pass/candidate-fail observations attached to
an `explicit` finding are admitted. IDs derive from the goal/entry and executable
hash; previously admitted identical assertions are deduplicated.

Ambiguous/out-of-scope findings are quarantined before execution. Original-failing
or non-reproduced findings are also quarantined; they are not converted into
candidate defects. Missing, invalid, infrastructure, or flaky explicit probes
mark validation incomplete and prevent a clean pass. Quarantined findings and
raw review summaries never enter repair feedback. Reports retain all findings,
classification, observations, and rejection reasons. A `pass` with nonzero
`quarantineCount` is qualified acceptance of the evaluated explicit contract,
not proof that all uncertainty has been resolved.

Admitted probes become immutable regression checks. They run before each later
review and can block acceptance even when that fresh reviewer returns `pass`.
Repairs receive the retained assertion source and current validated failures,
including older probes that regressed. At the end, the final admitted corpus is
replayed across **all** frozen versions for like-for-like repair/regression
metrics. This retrospective replay does not coach earlier versions. Held-out
checks still run only after live repairs terminate and never enter feedback.

New preserved stages are `regressions`, `validation`, and `corpus`, alongside the
existing build/freeze/visible/review/heldout stages. All use the same stage seals,
append-only execution records, interruption handling and resume validation.
Reports expose `rawReviewVerdict`, effective `reviewVerdict`, `acceptedProbes`,
`quarantined`, `validationComplete`, `persistentResults`, the final `corpus`, and
`transitions[].probes`. Probe failures are separate from the original finite
suite scores and signed goal measurements.

The scope classification is a semantic judgment supplied by the reviewer or its
adapter; quoting a goal and passing the reference does not prove a finding is in
scope. An adapter may use a separate scope adjudicator before returning findings.
The harness enforces the recorded classification and executable observations,
not semantic correctness or hostile-code isolation. Probes are trusted local
commands with filesystem/network access under the host execution environment.
Use an isolated runner for adversarial tests.

Configs without `reviewerProbes` retain the original review protocol and behavior.
Existing saved runs must resume with their originally pinned harness runtime;
new runtime code never rewrites their results. Response schemas now bind the exact
request hash to reduce model transcription errors, while validation still checks
it independently.


### Compare final candidates across runs

```sh
mnmx-harness compare RUN_A RUN_B --output NEW_DIRECTORY
```

Both runs must have completed with matching pinned requirements, check files
and reference. The comparison groups byte-identical reviewer probes by SHA-256,
retains their origins across all attempts and evidence rounds, and replays each
against fresh copies of the original and both final candidates. Replays include
executable quarantined findings and reviewer-authored `probes/comparison/*.mjs`
coverage cases. The latter can document passing behavior even when review found
nothing to repair. The harness lists findings without usable source under
`omissions`. Each target gets the larger configured repetition count and
timeout from the two runs. Read `comparison.json` for the original verdicts,
per-target observations and provenance. A successful comparison command means
the replay completed. Individual probes can fail or produce unreliable evidence.

Each build or repair seals `delegation.json`. The run report exposes it under
`attempts[].delegation`. For native Codex it records attributable lifecycle
events and worker thread IDs from the manager rollout. For harness-launched
workers it records completed worker invocations and their requested models.
Disabled delegation and unavailable telemetry have separate statuses.
Native Pi and Claude adapters currently provide no worker lifecycle telemetry.

### Correct reviewer evidence without rebuilding

From 0.3, `reviewerProbes.evidenceRetries` defaults to 2 and controls additional
reviewer correction rounds on the **same frozen candidate**. Set it to 0 to
stop immediately when the initial evidence is incomplete. Missing, malformed,
flaky or infrastructure-blocked explicit probes trigger evidence correction;
they never by themselves spend an artifact repair. A builder repair begins only
after evidence is complete and visible or admitted persistent checks fail.

Correction requests retain `kind: "review"` and add:

- `evidenceRound`: 0 for the initial review, then increasing integers.
- `evidenceFeedback`: the preceding round's blocking findings, error reasons,
  diagnostic details and original probe source text (or null). A correction
  reviewer should repair this evidence or explicitly withdraw/reclassify an
  unsupported claim with reasons, without expanding the review.
- `priorQuarantines`: stable IDs and all recorded quarantine findings from earlier
  attempts and completed rounds of the current attempt.
- `priorAcceptedProbes`: identities and findings for every prior admission.

These histories are reviewer-only. Builder feedback still includes only admitted
findings and retained checks, with a sanitized summary. The runtime does not
interpret semantic equivalence between findings or enforce an adapter's scope
judgments; an adjudicating adapter can use the history to keep those decisions
consistent. Earlier admitted probes remain binding even if a later correction
reviewer returns no findings.

The initial `review` / `validation` stages remain intact. Correction rounds have
`evidence-review-N` / `evidence-validation-N` stages. A sealed `evidence` summary
selects the final review and aggregates all admissions and quarantine records.
Historical `blocksAcceptance` flags describe their original round; the summary's
`complete` field says whether the latest round resolved evidence completion.
Reports add `evidenceRounds`, `evidenceRetries`, and `pendingEvidence`.

When the bounded correction batch is exhausted, `run`/`resume` throw an error
with code `EVIDENCE_INCOMPLETE`; CLI exits 2 and saves status `evidence-incomplete`.
The artifact and builder-repair budget remain unchanged. Explicitly invoking
`resume` authorizes another bounded review-only batch (one resumed correction
plus the configured additional retries), appending new rounds. Completed and
failed prior executions are preserved. No automatic unbounded retries occur.
Protocol-level invalid responses or process errors still interrupt execution;
resume retries the failed stage in a new execution without rebuilding.

A saved 0.2 run must keep its pinned 0.2 runtime. Configurations without reviewer
probes have unchanged behavior, and this release never edits historical results.


### Canonical review citations

From 0.3.1, dispatched review output schemas bind each finding's `goalId`,
`entryId` and full `requirementQuote` together. `findings.items.anyOf` contains one
closed object branch per acceptance entry; guidance goals with no acceptance
entries supply no branch. This prevents schema-constrained providers from mixing
an entry ID with another entry's text or quoting a README sentence instead of
the canonical acceptance string. Classification, executable probe and all other
finding fields remain required as before. The top-level schema stays an object.

The schema helper accepts `responseSchema('review', {goals: specs, ...options})`.
Without `goals`, it retains its generic form. Runtime validation for custom
adapters remains backward-compatible with nonempty exact acceptance substrings;
canonical provider schemas do not retroactively invalidate historical responses.

### Carry scope decisions between runs (opt-in)

Set `"scopeLedger": true` on a new run to record scope history, or import an
export with `"scopeLedger": {"file":"./scope-ledger.json","sha256":"…"}`.
This requires `reviewerProbes`. The complete goal bundle (including README)
must match exactly. The harness snapshots and pins the ledger, supplies history
only to reviewers, and derives exports from sealed validation stages:

```sh
mnmx-harness scope-export RUN_DIRECTORY --output NEW_LEDGER.json
```

Exports must be outside the preserved run and cannot overwrite a file. Use an
export as the next run's input; never edit a run's frozen snapshot. Resume checks
both the snapshot and imported source. Existing no-ledger configurations keep
their behavior.

Every finding in ledger mode includes a `scope` object:

```json
{
  "expectationId": "rpc.batch",
  "expectation": "Accept arrays of valid calls as a batch.",
  "basis": "requirement",
  "newExpectationReason": "Distinct from the single-request operation.",
  "reconsiderationReason": null
}
```

Reuse the ID and expectation text when rewriting a probe for the same behavior.
A new expectation requires a reason distinguishing it from existing ones.
`basis` is `requirement`, `probe-assumption`, or `original-defect`. The latter
two are evaluator observations, not binding exclusions. A probe failing on the
original is separately recorded as `original-failed`; that does not prove an
upstream defect. Exact aliases and relabeled IDs are rejected. Arbitrary
semantic paraphrases cannot be matched mechanically: this mapping is an explicit
reviewer responsibility, not a semantic-deduplication guarantee. Uncertain or
missing mappings do not admit a gate; malformed mappings require evidence
correction.

A conflicting `required`, `ambiguous`, or `excluded` interpretation is quarantined
as `scope-conflict`, with a linked unresolved record. `reconsiderationReason`
proposes a change but cannot authorize it. No conflicting probe becomes repair
feedback. `report.scope` exposes unresolved expectations separately from observed
acceptance: a run may pass its current gates while `scopeResolved` is false.
That is not convergence. A fresh reviewer cannot erase unresolved history by returning no findings,
reaffirming the previous requirement, or adding a probe-assumption/original-failed
observation. Pending conflicts remain latched across the complete decision chain
until an explicit reviewed input revision. Import validation rejects attempts to
reset that latch with an ordinary binding review record.

Reconsideration requires a separately reviewed input revision. Prepare a JSON
file with `expectationId`, `disposition` (`required`, `ambiguous`, or `excluded`),
`rationale`, `reviewer`, `evidence`, and `source`, then run:

```sh
mnmx-harness scope-revise LEDGER.json GOALS_DIRECTORY REVISION.json --output REVISED.json
```

This appends a linked record, preserves every earlier decision and writes a new
file. Import the new file in a **new run**. The CLI records reviewer identity and
evidence; it does not authenticate them or call an adjudicator. Reviewed revisions
are trusted configuration, like goals and check registries. Do not fabricate an
approval or use this command as automatic self-approval by the proposing reviewer.
An accepted revision still requires normal executable validation against both
original and candidate before a new probe can become a gate.

Command adapters must preserve the finding's `scope` object and pass the supplied
ledger/instructions to any separate scope adjudicator. When that adjudicator
changes a finding to a probe-assumption or original-defect observation, it must
update `scope.basis` as well as classification. Generic Codex adapters receive
this contract directly. Instruction-only read isolation remains unchanged.

The cohort `advance.mjs` helper carries history automatically for ledger-enabled
runs, pins its new input, and checks retained gates against that history. A gate
without an explicit mapping, with a non-required effective decision, or with an
unresolved conflict stops preparation. Old no-ledger experiments are not silently
migrated: mapping their retained gates and resolving historical contradictions
requires a reviewed migration before enabling this option. Extra probe admissions
must already have compatible identities in the imported history. The helper does
not automatically merge divergent scope ledgers or discard contradictory gates.

## Reporting supplemental compatibility results

After independent evaluation of a terminal run, attach a target summary to its frozen attempt. Both `status` and `report` then display the final attempt's measured compatibility beside the original gate verdict, and each evaluated attempt carries its own results. Use these commands to read current results after an external evaluation. The on-disk `status.json` is the snapshot from the last harness execution.

```sh
mnmx-harness attach-diagnostics RUN_DIRECTORY browser-checks TARGET_SUMMARY.json
mnmx-harness status RUN_DIRECTORY
```

The target summary contains a numeric `attempt`, the evaluated file manifest in `identity` (relative paths mapped to SHA-256 digests), and a nonempty `rows` array. Each row requires a unique `id`, a `status` of `pass`, `fail` or `infrastructure`, and a string `detail`. The command checks the manifest against the sealed freeze stage and retains the observations and source digest under `supplemental/<attempt>/`. Identical imports are idempotent. Each distinct evaluation uses its own suite name. Missing observations appear as `unmeasured`. A failing case appears under `known-failures` with its ID and detail. Infrastructure outcomes remain visible within each suite. The gate verdict and CLI exit code continue to express the original acceptance decision.

### Recurring reviews

From the project root, run `mnmx review --profile refinement` with both packages installed, or `mnmx-harness review --profile refinement`. Commit the profile as `mnmx/profiles/refinement.json`. An ES module with the same basename can export the config instead. For example:

```json
{
  "version": 1,
  "bundle": "../../goals",
  "budget": 2,
  "coverageEvery": 3,
  "scope": {
    "include": ["Source", "Docs/ledger.md", "Playtests/release.txt"],
    "exclude": ["Source/Generated"]
  },
  "agents": {"reviewer": {"type": "codex"}}
}
```

Profile paths for `bundle`, `source` and `history` resolve from the profile file. The project defaults to the invocation directory. Scope paths are literal project-relative files or directories. Git snapshots include tracked and unignored files, plus ignored files explicitly named in `include`. An optional `goal` selects the first investigation. Every `coverageEvery` automatic selections, the harness picks the least recently reviewed goal.

Read a criterion with `mnmx-harness evidence 'play.emergence#ordinary-play'`. Use `--history DIRECTORY` for a custom history. Each record includes the criterion wording, snapshot identity, cited findings, reviewer-reported build when available, and remaining questions. Text citations use excerpts. Capture citations bind the reviewer’s observation to the file’s SHA-256. Successive reviews receive the most recent assessment from each scope and a bounded list of changed paths since the previous review in the current scope. Older goal-level records still count toward coverage.

### Operating reconstruction runs

- `mnmx-harness doctor CONFIG.json` validates inputs, resolves executables, and checks access to local Codex and Pi state directories. It also lists quoted scenario and expectation text missing from the bundle. Review these as possible specification gaps. A run saves the same quote warnings in `preflight.json`.
- `mnmx-harness status RUN_DIRECTORY` includes the active execution, invocation, output byte counts and last output time. For Pi reviewers, set `agents.reviewer.repeatToolLimit` to an integer of at least two to capture structured turns and stop after that many consecutive identical reads with identical results.
- `mnmx-harness abort RUN_DIRECTORY` asks the running harness to stop its active process tree. Once status shows the interruption, use `mnmx-harness resume RUN_DIRECTORY`.
- Native reconstruction reviewers explain each failed visible case in `dispositions`. Each entry includes `caseId`, `compliant`, and `reason`. A noncompliant case needs a finding for the mapped criterion. Set `reviewDispositions: true` to enable this contract for a command reviewer.
- `mnmx-harness report RUN_DIRECTORY --summary` shows pass counts and visible case transitions, including byte-identical repair artifacts. An exhausted run is terminal. Use a fresh output directory for another repair budget.

### Shared verification for initialized queues

In `mnmx/loop.json`, list the evidence scopes each item needs and register runner commands in preference order. For example, this item needs both a simulation assertion and a screenshot. The operator can enable desktop verification later by changing `verification.desktop` to `true`.

```json
{
  "version": 1,
  "bundle": ".",
  "items": [
    {"id":"doorway","goal":"project.behavior","expects":"Verify the doorway placement and appearance.","evidence":["simulation","screenshot"]}
  ],
  "verification": {
    "desktop": false,
    "capabilities": [],
    "runners": [
      {"id":"editor","build":"terrain-42","desktop":true,"scopes":["simulation","screenshot"],"cwd":"fixtures","command":["./editor-check","{item}"]},
      {"id":"standalone","build":"terrain-42","desktop":false,"scopes":["simulation"],"cwd":"fixtures","command":["./headless-check","{item}"]}
    ]
  }
}
```

A runner wrapper emits one JSON event per stdout line prefixed with `MNMX `. Emit the start event when the test begins, then report each assertion actually executed. Assign each scope to a check suite that can establish the entire requirement. Successful exit certifies the reported scopes once all their checks have run.

```text
MNMX {"started":true}
MNMX {"scope":"simulation","name":"doorway placement","pass":false,"diagnostic":"doorway offset 240 cm"}
```

A failed assertion sends its diagnostic to implementation repair. An unsuccessful exit before startup lets other workers skip that runner on the same host and build. The harness records the resolved executable, working directory, build, assertions, and process exit alongside the logs. Command arguments support `{item}`, `{workspace}`, and `{node}`. Relative executable paths and working directories resolve in each candidate checkout. Update the registered build identity when rebuilding the verifier or restoring a failed environment.

Declare hardware or other prerequisites with a runner's `requires` array, such as `["controller"]`. List available prerequisites in `verification.capabilities`. The scheduler enforces these declarations and the desktop setting for registered launches. A project using the desktop restriction must migrate any unclassified `loopCheck` into the registry. Command adapters and project-authored wrappers are trusted to respect their declared behavior.

`mnmx loop --status` includes pending candidate revisions, assertion results, remaining scopes and retry conditions. Parallel workers continue through the backlog. Ordered queues wait at a pending item. Adding a compatible verifier or enabling a prerequisite makes a retained candidate eligible again. An edit to a claimed item's requirements or its relevant goal definitions requests revalidation. Other queue edits can proceed concurrently. A pending queue exits with status 1.
