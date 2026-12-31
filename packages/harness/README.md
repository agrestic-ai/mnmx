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
npm install --prefix . --save-dev /tmp/mnmx-packages/mnmx-engine-0.3.1.tgz /tmp/mnmx-packages/mnmx-harness-0.7.1.tgz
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

After an install in your project, type `npx --no-install mnmx-harness` where these
examples say `mnmx-harness`.

```sh
mnmx-harness critique config.json --budget 3
mnmx-harness critique config.json --goal onboarding --budget 1
```

The first command lets the reviewer choose from all goals with a critique question. The second investigates only `onboarding`. With a larger budget, automatic selection continues after the named goal. Each goal gets at most one investigation per run. The reviewer can end the run early when another investigation is unlikely to change the plan.

Each completed critique reports `usage.stages` and `usage.total`. For Codex and Claude Code these count input, cached input (already included in input), and output tokens across completed turns. Other adapters and stages without complete counters report `null`. A total requires counts for every stage.

A standalone caller can set `--plan-input-token-limit 100000`, or set `"planInputTokenLimit": 100000` in a recurring review profile. After investigation, the harness starts synthesis only if measured input across selection and investigation is below that threshold. Reserve room for synthesis when choosing the threshold. Investigation and synthesis can each consume more than the threshold. A deferred run returns `synthesis: "deferred"`, its reason, usage, and the completed reviews in `review.json`. It advances review history and ends there. A subsequent invocation starts a fresh review.

By default, every third automatic selection emphasizes neglected goals. Codex compares them against the weakest project outcomes. Other adapters take the least recently reviewed remaining goal. Unreviewed goals come first, with ties ordered by goal ID. A manual review refreshes the goal’s history. Editing the goal’s statement, question, or acceptance entries makes it eligible as unreviewed. History lives in `.mnmx/critiques` under the project. Use `--history DIRECTORY` to share a dedicated history location across invocations for the same project.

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

`--turns` counts critique-and-implementation cycles. `--budget` controls how many goals each critique may investigate (default 3). `--goal ID` picks the first goal of the first turn. Review history and the every-third-selection rule carry forward. The JSON report lists each turn’s critique directory, selected action, verification outcome, and changed files. Reports live under `.mnmx/loops/`. The harness writes a `.gitignore` into `.mnmx/loops` and `.mnmx/critiques` so that Git leaves them out. A project that already tracks files there keeps its own rules.

A turn usually takes 2 to 20 minutes. In a terminal the loop lists each step as it starts and prints a summary at the end.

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
    "orchestrator": {"type": "codex", "model": "gpt-6.3-astra"},
    "builder": {"type": "codex", "model": "gpt-6.1-terra"},
    "reviewer": {"type": "codex", "model": "gpt-6.3-astra"}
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

A built-in builder enables the default Codex orchestrator shown above. When the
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
    "orchestrator": {"type": "codex", "model": "gpt-6.3-astra"},
    "builder": {
      "type": "codex", "model": "gpt-6.1-terra", "subagents": true,
      "subagentPrompt": "Assign each worker a distinct module and verify the integrated result."
    },
    "reviewer": {"type": "codex", "model": "gpt-6.3-astra"}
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
    "orchestrator": {"type": "codex", "model": "gpt-6.3-astra"},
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
or probes directory and uses its configured permissions for shell commands. In a
loop, the builder can edit the project and run any shell command. In critiques
and loops, Claude Code may also read the folders that hold the request's goal
list, evidence list and captures.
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

Profile paths for `bundle`, `source` and `history` resolve from the profile file. The project defaults to the invocation directory. Scope paths are literal project-relative files or directories. Git snapshots include tracked and unignored files, plus ignored files explicitly named in `include`. An optional `goal` selects the first investigation. Every `coverageEvery` automatic selections, Codex explicitly compares neglected goals against project needs. Other adapters pick the least recently reviewed goal.

Read a criterion with `mnmx-harness evidence 'play.emergence#ordinary-play'`. Use `--history DIRECTORY` for a custom history. Each record includes the criterion wording, snapshot identity, cited findings, reviewer-reported build when available, and remaining questions. Text citations use excerpts. Capture citations bind the reviewer’s observation to the file’s SHA-256. Successive reviews receive the most recent assessment from each scope and a bounded list of changed paths since the previous review in the current scope. Older goal-level records still count toward coverage.

#### Weekly operational measurements

For a goal named `forecast-coverage`, write a small aggregate to `observations/coverage.json` before invoking the review. Count all eligible listings in the denominator, including listings with no forecast. For example, a weekly export could contain:

```json
{"observedAt":"2026-11-28T20:00:00Z","numerator":17,"denominator":240}
```

Save this profile as `mnmx/profiles/coverage.json`. Keep the production database outside the included paths. The goal’s critique question should name the population, time window and meaning of the numerator. For a league breakdown, configure one measurement path per league.

```json
{
  "version": 1,
  "bundle": "../../goals",
  "goal": "forecast-coverage",
  "budget": 1,
  "dailyAttemptLimit": 1,
  "scope": {"include": ["src", "observations/coverage.json"]},
  "measurements": [
    {"goal": "forecast-coverage", "path": "observations/coverage.json", "maxAgeHours": 24}
  ],
  "trackFindings": true
}
```

Run `mnmx-harness review --profile coverage`. The harness evaluates the file in the frozen snapshot and passes its status to the reviewer. Reports and review history distinguish `current`, `stale`, `missing` (including files outside the scope) and `invalid`. Use UTC timestamps with seconds and optional milliseconds. Counts must be nonnegative integers with numerator at most denominator. Zero eligible observations are valid. A future timestamp or malformed sample is invalid. The reviewer gets the observation time and counts for current and stale samples, plus instructions to cite current counts and identify unavailable evidence.

The optional `dailyAttemptLimit` counts guarded standalone invocations sharing the history directory per UTC calendar day. The harness reserves a slot under the history lock before the first reviewer stage. Failure, interruption and deferred synthesis consume the slot. Once exhausted, a call returns `status: "skipped"` and `reason: "daily-attempt-limit"` without launching an agent. An overlapping call can receive the existing history-lock error. Configure all scheduled callers against the same history and limit to share the allowance.

#### Recurring finding decisions

Set `trackFindings` to receive a history-local ID for each material gap. Look up the ID in the report’s `findings` or an action’s `findingIds`. Feed the operator’s decision back through the same profile, for example:

```json
"findingDecisions": {
  "finding-1": {"status": "deferred", "reason": "Revisit once the season opens."}
}
```

Supported statuses are `accepted`, `deferred` and `rejected`. A trusted JavaScript profile can generate this map from a proposal ledger. The next investigation receives prior findings for the goal, their citations and their decisions. The reviewer matches recurring issues by meaning and returns their existing IDs. Raising a matched, decided finding again requires a changed citation and an explanation. Old review records remain readable. Tracking begins when enabled. Command reviewers using tracking must return the additional `priorFindingId` and `evidenceChange` fields from the generated schema.

### Operating reconstruction runs

Use the directory you passed to `mnmx-harness run` with `--output` for these run commands. If a resume stops at the initial input checks, the saved status still describes the preceding execution. For a supervised review started with `loop start --supervised`, inspect the saved decision with `npx --no-install mnmx-harness loop doctor --run RUN`. Replace `RUN` with the review directory.

- `mnmx-harness doctor CONFIG.json` validates inputs, resolves executables, and checks access to local Codex and Pi state directories. It also lists quoted scenario and expectation text missing from the bundle. Review these as possible specification gaps. A run saves the same quote warnings in `preflight.json`.
- `mnmx-harness status RUN_DIRECTORY` includes the active execution, invocation, output byte counts and last output time. For Pi reviewers, set `agents.reviewer.repeatToolLimit` to an integer of at least two to capture structured turns and stop after that many consecutive identical reads with identical results.
- `mnmx-harness abort RUN_DIRECTORY` asks the running harness to stop its active process tree. Once status shows the interruption, use `mnmx-harness resume RUN_DIRECTORY`.
- Native reconstruction reviewers explain each failed visible case in `dispositions`. Each entry includes `caseId`, `compliant`, and `reason`. A noncompliant case needs a finding for the mapped criterion. Set `reviewDispositions: true` to enable this contract for a command reviewer.
- `mnmx-harness report RUN_DIRECTORY --summary` shows pass counts and visible case transitions, including byte-identical repair artifacts. An exhausted run is terminal. Use a fresh output directory for another repair budget.

### Shared verification for initialized queues

For a subproject created with `mnmx project create`, start the loop from the child directory. Its reviewers and builders receive the local outcome plus ancestor goals and acceptance criteria, with their project paths. The worktree snapshots each level's controls. If an ancestor edits those requirements during the turn, the candidate returns for review against the new direction. Verification commands, queue items and history belong to the child. [Subproject workflow](../../docs/cli.md#give-a-subproject-its-own-outcome)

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

Commit a project check and its supporting files before registering a new build. On an eligible retry, the loop combines a new or changed check with the saved work in a separate worktree. It also compares committed files named directly in the command. Change the build when you update imports, fixtures or external tools, or to retry a check that failed to start. If both sides changed the same lines, the loop keeps the item open and lists the files for review.

Enabling a prerequisite or adding a check uses the current configuration. The loop keeps passes from unchanged runners unless it brings in changes to project files beyond the configuration and goals. It reruns the required checks after such changes. A new configuration snapshot can change the resulting commit. The original commit is recorded in `resumedFrom` and remains in its history. Other uncommitted files stay in your checkout.

## Supervised loops

Use the current session as reviewer and builder through either installed CLI. A run directory holds the stage requests, accepted responses, frozen baseline, and verification results. Each command exits after the handoff. You can return to the run from another session.

This example profile, `review.json` at the application root, expects an existing critique goal in `goals/goals.json`. Its replay command ingests the retained response into a temporary catalog and prints a JSON object of measured results to stdout.

```json
{
  "version": 1,
  "source": ".",
  "bundle": "goals",
  "goal": "catalog.coverage",
  "budget": 1,
  "maxRepairs": 1,
  "candidate": {
    "include": ["src", "tests", "goals", "package.json", "fixtures/jacket.json"],
    "exclude": ["src/runtime"],
    "scratchEnv": ["CATALOG_DATA_DIR"]
  },
  "loopCheck": ["{node}", "--test", "tests/catalog.test.mjs"],
  "replayCases": [{
    "id": "retained-jacket",
    "input": "fixtures/jacket.json",
    "command": ["{node}", "tests/replay.mjs", "{input}"],
    "assert": {"factualCoverage": 0, "missingDimensions": ["chest", "waist", "length", "sleeve"], "providerCalls": 0}
  }],
  "limits": {"goals": 1, "sessions": 6, "elapsedMs": 1800000}
}
```

```sh
mnmx loop doctor review.json --smoke
mnmx loop start review.json --supervised
mnmx loop next RUN
mnmx loop respond RUN --from answer.json
```

1. Doctor prints the paired versions, a fingerprint of the installed engine build, compatibility, Node version, eligible goals, executable checks, included paths and hashes, scratch variables, and limits. Its stage estimate shows whether the longest configured turn fits the session allowance. Its smoke turn exercises the handoff using the selected project's goal and snapshot with local fixture answers. To also test the project runtime, set `smokeCheck` to an offline verification argv array. Doctor runs that command in a fresh copy with the configured scratch variables and reports its result.
2. Start returns the first handoff. Inspect its `workspace` and `responseSchema`. Set `requestHash` in the response to its `token`. Each accepted response returns the next stage or a final report. The handoff lists scratch environment overrides for commands you run yourself. A validation error leaves the stage open for correction. A repeat of an accepted answer returns the current handoff.
3. Review and planning use a disposable inspection copy. The implementation handoff creates a separate editable candidate and identifies the selected action. A maintenance goal can trigger a goal-revision decision first. To accept a revision, include the goal bundle in the manifest. The harness checks that edits to the bundle change precisely the accepted goal IDs.
4. Early inspection edits are retained as a patch and the inspection copy is restored. Inspect the patch and resubmit the review or plan against the restored baseline. During implementation, `mnmx loop apply-early RUN` checks the fresh candidate and reapplies the patch.
5. Respond to implementation or repair after editing the candidate. The harness freezes the submitted files and runs each configured verification or replay in a fresh copy, with a separate scratch directory for each command. The report links baseline and candidate results, assertions, actual values and subprocess logs. When the project's own check fails and has not passed earlier in the run, the harness runs it once on the unchanged project before it issues a repair. If it fails there too, the run ends `blocked` and names the command, exit code and a configuration problem (a command that refers to files outside the project copy cannot run). `mnmx loop doctor PROFILE --check` runs this baseline check and reports `verification` false with `verificationReason`. A failed replay case goes straight to repair. Success ends `implemented` after independent checks pass, or `implemented-unverified` when no check or replay case is configured. Either exports a binary-capable Git patch and baseline file hashes, and the final report's `apply` field holds the exact command (`argv` and `command`) that applies the patch to the source checkout from any directory. Add `--check` after `apply` to test it first.
6. After independent checks pass (or when none is configured), the harness issues a read-only `acceptance` stage. Its handoff gives the goal's criteria, the accepted plan action, the path of `candidate.patch`, a read-only copy of the submitted candidate in `workspace`, the baseline path and the check results. Cite candidate files with `candidate:PATH` artifact IDs or `{path, quote}`. The reviewer reads the change against every criterion and the plan, confirms the planned action was done, looks for anything it removed, weakened or broke that the criteria or plan said to keep, and reports what it could not check. The answer is `{requestHash, accepted, findings:[{criterion, problem, evidence}], unverified:[…]}`. `accepted` true needs no findings. `accepted` false needs at least one finding, each with evidence that matches a candidate file. When accepted, the run ends `implemented` (or `implemented-unverified`) with the answer under `acceptance` in the report and receipt, and its `unverified` strings join `unresolved`. Otherwise the findings go to the builder as `failure.acceptance` in a repair, which uses a repair attempt like a failed check. After a repair, verification and acceptance run again. When repairs run out, the run ends `blocked` with "Acceptance review found problems; repair limit reached" and keeps the findings in the report. The stage uses one session, so the default `limits.sessions` rises by `1 + maxRepairs`, and doctor's `stageEstimate` counts it. Set `"acceptanceReview": false` in the profile to skip the stage. The receipt then records `acceptance.ran: false` and `unresolved` says "No review of the candidate against the goal was run."

Use project-relative source paths. Explicitly included files may be Git-ignored. Without a candidate manifest, the harness can reuse an existing review scope with an include list or snapshot the tracked working files in a Git project. For an existing profile in a conventional location such as `review.json` or `mnmx/loop.json`, run `mnmx loop start --supervised` from the project root. Source selection and scratch variables isolate the files supplied to trusted commands. Commands execute with the caller's OS permissions. Configure the application to use the scratch directory and a local provider stub for offline replay. Assertions compare named top-level JSON values by deep equality, including arrays. The harness pins the retained input bytes for both runs. A replay command may use `{baseline}` for a frozen observer script and `{workspace}` for the application version under test. An expectation of zero provider calls requires the application runner to measure and emit that count.

To test the unchanged project, run `mnmx loop doctor review.json --check`. To open a review, run `mnmx loop start review.json --supervised`. Each command rejects options that belong to another action before it reads the profile or changes a run. To inspect a saved run, use `mnmx loop doctor --run RUN` on its own.

### Run history, goal order and evidence

Each supervised start reads the finished earlier runs of the same project from `PROJECT/.mnmx/supervised/run-*/state.json` (older or malformed runs are skipped). The review and plan handoffs for the goal carry `history: {lastReviewedAt, lastStatus, lastRun, open}`. `open` holds at most 12 items of up to 300 characters from that goal's most recent finished run: criteria it left unverified, acceptance questions it could not check, its blocking reason and planned actions it did not implement. The reviewer checks whether each still holds, and the planner prefers finishing an open item over new work when it addresses the reviewed gap.

Without `--goal` (and without a `goal` in the profile), the goals are taken in this order: never reviewed in a finished supervised run, then longest since review, with ties broken by more open items and then file order. `mnmx loop next-goal [PROFILE] [--project DIR]` prints that ranking as `[{goal, lastReviewedAt, lastStatus, openItems, reason}]` without starting a run.

A profile can declare evidence commands for outcomes the source copy cannot show, such as profit or search accuracy:

```json
"evidence": [{"id": "panel", "command": ["python3", "checks/score.py"], "maxBytes": 200000, "timeoutMs": 120000}]
```

At start, each command runs once in the live project directory (it should only read). Its stdout (cut at `maxBytes`) is saved as `RUN/evidence/ID.txt` with a header `ID.json` holding the command, exit code, start time and byte count. It is registered as the artifact `evidence:ID`, with its capture time in `captures`, and copied read-only to `.evidence/ID.txt` in the inspection copy. Evidence never enters the candidate or the patch. A command that fails or times out does not stop the run; it is listed under `missingEvidence` in the review and plan handoffs and is not registered as an artifact. `mnmx loop doctor --check` runs each command once and reports `evidence.ID.ok`.

If the project has a queue (`mnmx/loop.json`), the first handoff lists its eligible items as `queue: [{id, goal, expects}]`. This is read only: a supervised run does not claim or finish queue items, so choose a goal that matches one and avoid items the scheduled loop is working on.

### Scheduled continuation

Use the same project, profile and scheduling key for every wake of one admitted job.
For example, a scheduler can supply its daily ledger slot to
`mnmx loop start review.json --supervised --key "$slot"`. Repeating the command
returns the same run, including a terminal result. Save the returned run directory
before handling a stage. A new key starts a new run subject to the configured limits.

`mnmx loop continue RUN` consumes any answers saved at the handoff's `answerFile`
and returns the next handoff or result. Write each answer atomically and include
the current request token. The current scheduled session can provide the answers
without starting another model session. For an unattended project with an existing
stage handler, use `mnmx loop continue RUN --driver /absolute/path/to/handler`.
MNMX calls the executable with the saved handoff JSON path, in the issued workspace
with its scratch environment. The handler prints one response JSON object to stdout.
Budget any model calls inside the handler through the project's normal admission
policy. The harness enforces the run's session count, command timeout and deadline.

The driver advances until completion, a pacing wait, or an evidence request.
At a wait, resume at the returned eligibility time. For a retained artifact, request
a capture with allowance zero and deliver it with `requestsUsed: 0` and its usage
receipt. The coordinator can resume the same supervised run after supplying it.
Each stage invocation keeps its stdout and exit record. Restarting reuses a successful
answer. If a driver cannot launch or exits unsuccessfully, the next `loop continue`
with a driver starts a numbered attempt (`TOKEN-driver`, `TOKEN-driver-2`, ...) and
keeps the earlier ones as evidence. Two drivers never run at once. If an attempt's
exit is unknown, inspect it and supply the answer for that token before continuing.
When the harness rejects a driver's answer, it issues the same stage again with a
`rejection` field (and the text in `instruction`) holding the error. A second
rejection for that stage fails the run. Answers given through `loop respond` are not
retried this way; resubmit them.

A driver may add a top-level `usage` object to the response it prints:
`{"inputTokens":1200,"cachedInputTokens":800,"outputTokens":90}`. These are
nonnegative integers and `cachedInputTokens` cannot exceed `inputTokens`. The harness
removes `usage` before validating the answer and records it for that stage in the
receipt, marked as driver-supplied. Without it the stage shows no counters.

Every handoff carries `remainingMs`. The run's time limit (`limits.elapsedMs`, one
hour by default) starts when the run starts. Set `"clock": "first-answer"` in the
profile's `limits` to start it when the first answer is accepted, so reading the first
handoff costs nothing; such a run has no `deadline` until then. Each entry in the receipt's `usage.stages` records `answeredBy`, `driver` or
`session` (answered through `loop respond`), and the receipt's `independence` is `separate` only when
every answered stage, including review, plan and implementation, came from a driver
process. Otherwise it is `unseparated` and `unresolved` says that review and build may
have been answered by the same agent.

`mnmx loop doctor PROFILE --driver /absolute/path/to/handler` probes the driver once.
It runs in the project directory with `MNMX_DRIVER_PROBE=1` and no arguments, with a
two-minute limit. The handler should confirm that its model command can answer, then
exit 0. A nonzero exit or launch failure sets `checks.driver` to false and reports
the handler's stderr as `driverReason`.

`mnmx loop template RUN` prints a blank answer for the open stage on stdout, with every
required field present and `requestHash` set. It prints a one-line hint for each field
on stderr. The template does not validate until you fill it in.

When a run ends `implemented` or `implemented-unverified`, `mnmx loop apply RUN [--to DIR]`
copies the submitted files into the project (or into the checkout at DIR) and deletes
the files the candidate removed. Before writing, it checks the contents and permissions
of every affected file against the run's baseline and checks the directories needed
to reach them. Applying executable changes requires a filesystem that supports Unix permissions.
If local work conflicts or a path uses a symbolic link, it lists the conflicting
paths and leaves the checkout unchanged. For example, a local file named
`src/messages` blocks the addition of `src/messages/en.mjs`. Move that file
aside and retry the same run. Once the change is in place, another apply
reports `alreadyApplied`. The run records `landed: {at, files, project}`
in its state, report and receipt. After committing, `mnmx loop land RUN --commit SHA`
compares file contents and the executable bit in that commit with the sealed candidate.
It records `landed.commit`, `landed.matches` and `landed.amended` (the files that differ).
Git does not track other Unix permissions. The command works whether or not `loop apply` was used.

Each run keeps several copies of the project. The harness clones them with
copy-on-write where the filesystem supports it. From a project, `mnmx loop prune
[--keep-days N]` (default 7) deletes the inspection, candidate and scratch copies and the
check workspaces of finished runs older than N days. It keeps state, manifest, goals, stage
records, `candidate.patch`, the baseline, the submitted candidate and the check logs, so
`recheck`, `loop apply` and `loop land` still work. It never touches a run that is pending,
waiting or awaiting capture, and it prints the runs pruned and the bytes freed (apparent
file sizes).

Run `mnmx loop doctor --run RUN` when a scheduled job exits with work outstanding.
It reads the saved stage, rejected answer or verification evidence, remaining session
allowance, deadline and next action. It accepts supervised, standalone review and
loop result directories. For a scheduled success, record the run's terminal verdict,
independent verification, and scheduler identity alongside the application's ledger.

### Pacing and series reports

`budget` bounds investigations in a critique. `limits.goals`, `limits.sessions`, `maxRepairs` and `limits.elapsedMs` let operators bound investigations, stage starts, repair attempts and elapsed time separately. A supervised handoff consumes one stage slot. Re-reading the same handoff is free. For autonomous loops, checks run before adapter launches, including selection, synthesis, goal decisions, implementation and repair. Parallel queue workers in one invocation share configured limits.

To consult a project ledger before admission, set `limits.reserve` to an argv array such as `["{node}", "/absolute/path/reserve.mjs", "{request}"]`. Read the request's stage, token and deadline. Key reservations by token so retrying a hook is idempotent. Print `{"allowed":true}` or `{"allowed":false,"nextEligibleAt":"2026-12-01T00:00:00Z","reason":"daily cap"}`. The run retains the request, hook output and decision. A supervised caller receives `waiting` and can call `next` at the indicated time. An autonomous loop waits within its elapsed allowance.

Start a retry with `mnmx loop start review.json --supervised --retry PRIOR_RUN`. Read the series with `mnmx loop series PRIOR_RUN RETRY_RUN`. The report counts outcomes, links a blocked attempt to its retry, and separates implementation, isolated verification, application events and unresolved questions. It also reads completed autonomous loop reports. An implementation response alone supplies no independent verification or live observation.

### Criterion routing and application outcomes

A goal can declare `"applicability":{"dimensions":{"kind":"reference"},"houses":{"kind":"survey"}}` for entries already defined in its `acceptance`. All fields in a rule match exact string values. Entries with no rule apply to every job. Use `mnmx explain GOAL JOB.json --config mnmx.config.mjs` before dispatch to inspect included and excluded entries and mismatched fields. Omit GOAL to explain the entire graph. In a critique profile, `job` filters the acceptance entries sent to the reviewer. In an engine submission, pass `job` to include routing in the preview and sign the job metadata, included criterion IDs and their statements in each decision. Existing governing holds still apply.

The engine CLI returns `decisionIds` keyed by goal on submit. A project adapter can implement `applicationEvents(decisionId, signedRecord)` to look up its queue jobs, provider requests and ingestion results. Return an array of events with a unique string `id`, project-defined `status`, and timestamp `at`. Optional fields are string `identifiers`, numeric `measurements`, a string `evidence` reference and boolean `terminal`. For example:

```json
[
  {"id":"provider-3798","status":"provider-completed","at":"2026-11-28T20:00:00Z","identifiers":{"request":"3798"}},
  {"id":"ingestion-3798","status":"ingested","at":"2026-11-28T20:01:00Z","measurements":{"unreviewed":6},"terminal":true}
]
```

`mnmx outcome GOAL DECISION_HASH --config mnmx.config.mjs` reads the goal's verified decision chain and asks the application for events keyed by that hash. The decision carries the engine signatures. Events are attributed to the project adapter. A monitor can stop when the latest event has `terminal: true`, including a project-defined terminal failure. Empty history is pending. Use `mnmx loop link-outcome RUN GOAL DECISION_HASH --config mnmx.config.mjs` to associate a supervised run with the decision. `mnmx loop series RUN --live` refreshes those events. This association records the operator's choice of decision.

### Recheck a retained candidate

A recheck repeats the checks and the plan's own check, not the acceptance review. Files that the review rejected stay blocked after a recheck, with the findings in `unresolved`, and a plan check that fails also keeps the run blocked. A recheck is refused while a review or a repair is open: answer that stage or continue the run first. When the builder did not confirm the change, or nothing changed, `loop doctor` gives the linked retry. When the project's own check failed, a recheck helps only if the cause was outside the candidate. If the check also fails on the unchanged project, correct the profile and link a retry. A run that stopped before its review (session or time limit) becomes `implemented` when its checks pass, and `unresolved` then says that no review of the candidate against the goal was run.

Run `mnmx recheck RUN --scratch-env PACING_DIR` to rerun the independent verifier with a fresh pacing directory. For other nonsecret overrides, use `--env verifier-env.json` with a JSON object of string values. In a multi-turn autonomous run, `--turn N` selects a turn. The default selects the latest retained candidate. A recheck verifies the sealed source digest, runs in disposable copies, and appends its verdict without invoking the reviewer, planner, builder, or reservation hook for model sessions.

The run's `receipt.json` records stage usage, cached input, missing usage, and independent verification evidence. Per-check results record the executed argv, explicit environment settings, exit code, stdout and stderr paths. Use profile `verifierEnv` for fixed nonsecret settings, or `verifierEnvKeys` to record relevant inherited values. Keep credentials out of both fields. A recheck can correct the verification verdict while the original attempt and any signed queue decision remain in history. Runs created before candidate sealing may lack enough evidence for an exact recheck.

### Plan a claim and request a capture

If a plan cites an unknown artifact, the planner gets one correction using the same catalog. The original stays on disk. Critique records the second request under `plan-correction`. Supervised work returns a fresh read-only planning handoff with the rejected answer and the validation error. Use its new token. The usual time and session limits apply. A second invalid citation stops that plan before implementation. The harness never substitutes a similar filename.

Each new supervised plan action specifies `contract`, one testable `claim`, `evidenceIds`, and a verification step. Reviewers cite binary or compressed artifacts using `{"artifactId":"source:fixtures/weather.gz","observation":"Five hourly rows"}`. The harness resolves the ID and records the actual SHA-256. Native autonomous reviewers use this contract as well. Existing command adapters can opt in with `"claimPlans":true`.

A supervised plan action may also carry a `check`: `{"command":["{node}","--test","tests/cart.test.mjs"],"expectBefore":"fail"}`. `expectBefore` is `fail` (the default) or `pass` for a guard that must keep passing. The command runs the way `loopCheck` does, in a fresh copy with the scratch environment and the run deadline, and may use only `{node}`, `{workspace}` and `{scratch}`. For the action being built, the harness runs it once on the unchanged baseline (the result is kept for the run under the command, the verifier environment and the scratch variables, so a recheck with other settings runs it again) and on each submitted candidate, and records `planChecks` in the report and receipt with the command, the exit result before and after and a status. `confirmed` means the check behaved as expected before and passes after. `not-distinguishing` means it did not behave as expected on the unchanged project (for example it passed when it should have failed), so it does not show the change did anything. The run still proceeds and `unresolved` gains a sentence. `cut-off` means the run's time limit stopped the check, so it is not a verdict. An interruption (SIGINT or SIGTERM) is no result either: on the candidate the status is `cut-off` and the finish reason and `loop doctor` name the interruption; on the unchanged project the result is not kept and is never `confirmed`, and `unresolved` says it was interrupted. A check that reaches the output limit is a real failure and stays `failed`. The unchanged project gets at most half of the time left. If that share, or the command's own time limit, stops it while the change's own attempt finishes and passes, the status is `not-distinguishing` for either `expectBefore`: `unresolved` says the check was stopped by the time limit on the unchanged project, so it is not known whether it passes there. A result that the run's time limit stopped is not kept, so a recheck runs the unchanged project again; one that the command's own limit stopped is kept, because it would stop there again. The plan stage refuses `{baseline}` and `{input}` and any argument that is only an unknown placeholder such as `{foo}`. `{node}`, `{workspace}` and `{scratch}` are replaced everywhere in the command, also inside `"${workspace}"`, so a script needs other variable names; other braces, as in `"${F}"`, are fine. `failed` means it fails on the candidate. That counts as a failed verification and issues a repair. A plan without a `check` is unchanged.

Record independently supported facts in review `assessments`. Each assessment has `claim`, `status` (`passed`, `failed`, or `unknown`), `basis`, and `evidence`. A passed or failed assessment requires a citation. For example, record successful archive acquisition and unknown pre-race eligibility separately when the capture lacks a publication timestamp.

If a plan lacks evidence, return empty action lists and an `acquire` object. When evidence is available, set `acquire` to null. If only an event or a simulation step identifies the window, the planner can return `acquire` with `source`, `allowance` and a description in `windowNeeded`. The coordinator confirms the calendar bounds before a capture request is issued.

Run `mnmx loop doctor --run RUN` for a missing window or a retained critique blocked on capture dates. Copy its `correction` object to a separate file, fill in the confirmed bounds, and run the printed `request-data` command. The plan token binds this correction to the original source, allowance and review. Use the new request ID for delivery. The original plan and receipt remain available for inspection.

An isolated supervised worker can also submit a request from its current stage:

```sh
mnmx loop request-data RUN --from request.json
mnmx loop supply-data RUN --from delivery.json --file forecast.gz
```

`request.json` contains the current stage `token`, one `source`, ordered `start` and `end` bounds and a nonnegative integer `allowance`. Use calendar dates such as `2026-01-31` or zoned timestamps such as `2026-01-31T18:30:00Z`. Use zero for retained evidence. The coordinator performs the fetch through its own ledger. Delivery supplies the returned `requestId`, matching `source`, `fetchedAt`, `requestsUsed`, and a nonempty `usageReceipt` reference. An optional `sha256` is checked against the delivered bytes. The harness rejects over-allowance deliveries. It returns the stage with the capture ID and digest. Each independent check receives copies of the captures under `MNMX_CAPTURES`, named by request ID. For an autonomous planner's acquisition request, supply to the **critique directory** printed for the turn. The next review of the requested goals in that history and scope can cite the capture.

A supervising session with externally measured token counts may attach `--usage FILE` to `loop respond`. Supply `inputTokens`, `cachedInputTokens` and `outputTokens`. The receipt identifies caller-supplied usage. Stages without counters appear in `missing`; measured subtotals remain available.

### Inventory scheduled jobs

Register the jobs you expect in `mnmx/jobs.json`, for example:

```json
{"jobs":[{"id":"supervisor","profile":"college","intervalMs":86400000},{"id":"nhl-heartbeat","profile":"nhl"}]}
```

Have the scheduler invoke `mnmx jobs run supervisor`, or set `MNMX_JOB_ID=supervisor` for its existing `mnmx review --profile college` call. Run `mnmx jobs` from the project root for each job's configured profile, last observed invocation and verdict, run directory, and next eligibility. The inventory derives eligibility from a reported daily limit or the declared cadence. Registration does not schedule a job. A registered heartbeat still running an old script appears as `never-observed`. Untagged invocations cannot establish which external job ran.

## Feedback on project direction

A playtester, dependent project, or testbed can send an observation to the upstream project's local inbox. Put the observed release, build ID, or commit in `version`. Use `source: "user"` for a person's report and `source: "harness"` for a machine observation. Give each playtest or downstream run a distinct `origin` so independent observations can be counted separately.

```json
{
  "source": "user",
  "origin": "playtest/session-18",
  "version": "demo-3",
  "observation": "I finished the tutorial twice and still could not tell when my partner needed help."
}
```

```sh
mnmx-harness feedback submit playtest.json --project ./game
mnmx-harness feedback from-run ./testbed/run-41 --version demo-3 --project ./game
mnmx-harness feedback triage ./game/critique.json --version demo-4 --project ./game
```

To send feedback between checkouts, transfer the JSON from the producer’s submit or from-run command and pass it to feedback submit in the upstream checkout. Replaying an identical submission returns the same ID. For a completed harness run, `from-run` captures the final candidate fingerprint, review, and check failures. Its version argument identifies the receiving project's version used in that run.

Triage is an explicit agent invocation outside the build and repair loop. It reads a snapshot of the project and its configured goals using `agents.reviewer` by default. Set `agents.feedbackConsumer` in the same config to select another adapter. Each decision records the observed and current versions, project fingerprint, and rationale. When the desired behavior is missing from the goals, the consumer can propose revised wording. When an existing active goal already covers the behavior, it can choose `queue-work` and supply a verifiable expected outcome. The decision returns the work item with its goal, feedback ID, and versions. Initialized projects expose it to `mnmx claim-next project.queue` and `mnmx loop` after configured items, subject to the same dependency and completion checks. Repeated triage of the same report for the same goal reuses the first item. The consumer can also keep the goals without queuing work, identify outdated feedback, or request more evidence. A proposal goes through the project's usual goal maintenance process. Submissions and decisions are retained in `.mnmx/feedback/`. Repeating triage on the same version, snapshot, and goals reuses the recorded decisions.

## Estimate a Luna worker's daily budget

Pass JSON on stdin to `mnmx-harness token-budget -`, or supply a JSON file.
For example, the following discovery and extraction totals cost 5,730,960
nanodollars ($0.00573096) at standard short-context rates.

```json
{"model":"gpt-6-luna","usage":{"inputTokens":110576,"cachedInputTokens":61696,"outputTokens":452},"budget":{"dailyLimitNanoUsd":500000000,"settledNanoUsd":0,"reservedNanoUsd":0}}
```

Input includes cached reads and any separately reported cache writes
(`cacheWriteTokens`). Report explicit zero counts when measured.
Use `context: "long"` for an identified long-context request. Estimate different
pricing contexts separately. Aggregate job input cannot identify the context
length of an individual request. The estimate uses the published standard
[Luna API rates](https://developers.openai.com/api/docs/models/gpt-6-luna),
excluding tools and tier surcharges. Signed-in Codex billing is separate.

For admission, supply projected usage and the UTC day's settled and outstanding
amounts inside the worker's existing ledger transaction. Reserve the returned
`estimatedNanoUsd` under a unique attempt ID when `admission.allowed` is true.
A successful command can return `allowed: false`. For settlement, omit
`budget`, pass measured usage, and replace that reservation with the returned
estimate once. Retain an estimate for missing usage. Actual usage may exceed a
reservation. The project owns reservations, UTC rollover, provider backoff,
and reconciliation. One USD is 1,000,000,000 nanodollars.

## Supervise a research job

Run `mnmx-harness supervisor run CONFIG REQUEST` from the existing queue worker.
The command launches one read-only, ChatGPT-authenticated Luna session for a
stable job key and stage. The application schedules work, validates source
evidence and commits its domain result. Keep the frozen request in the queue
until ingestion finishes, and reuse its key after restart.

CONFIG specifies absolute paths `root` (private durable storage), `codex` and
`ledger`, plus positive integers `dailyLimitNanoUsd` and `timeoutMs`.
REQUEST supplies `key`, `stage`, `prompt`, `projectedUsage` (as in token-budget)
and `search` (live, cached or disabled). Optional fields are `domains` (required
for cached search), `schema` (Codex JSON output schema), and `reasoning`
(low by default). Ask for a JSON answer.

The ledger executable receives a single argument, reserve or settle. Read one
JSON object on stdin with key, stage, attempt directory, model, daily limit,
status, token usage and estimatedNanoUsd. Atomically reserve within the UTC-day
budget and return {"allowed":true} or {"allowed":false}. Settle using the
original day and return {"ok":true}. Hooks must be idempotent by attempt, even
if acknowledgement is interrupted. A usage_unknown settlement retains the
reservation estimate. Pass caller-specific accounting policy through the ledger.

A completed result names the raw Codex events, JSON answer and metered usage.
Reopening the key verifies the retained files and returns the same receipt.
A different request under the same key is rejected. After an interrupted
launch MNMX can recover a retained completed turn. An ambiguous launch keeps
its evidence and never automatically launches a second Codex call for that key.
A blocked or denied result exits 1. Caller-level retries must retain the key.

For an explicit no-reasoning stage use `"reasoning":"none"`. To erase retained
research content after settlement, run `mnmx-harness supervisor redact CONFIG KEYFILE`.
The key file supplies key and stage. A permanent tombstone prevents redispatch.
Apply project redactions to external ledger, queue and ingestion copies separately.

## Choose a bounded action

The same API works for a code repository, a service desk or a field study. Start with
one outcome, a trusted list of permitted actions and your own units. The host can
propose new opportunities even when its queue is empty.

```js
import {reserveOpportunity, settleOpportunity, reviewPredictions} from '@mnmx/harness'
const grant = {project:'library', goal:'return-visits', action:'review-counts'}
const state = {resources:{minutes:{limit:60, protected:15, price:0.1}}, reservations:[]}
const study = {...grant, id:'week-2', experiment:'repeat-visit', subject:'branch-2/week-2',
  check:'Compare independent attendance counts', stop:'One review',
  cost:{minutes:20}, benefit:6, probability:0.5, learning:1, observeBy:'2027-01-09T12:00:00Z'}
const request = {asOf:'2027-01-08T12:00:00Z', grants:[grant], opportunities:[study], waitValue:0}
const turn = reserveOpportunity(state, request, 'run-1')
if (turn.plan.choice) {
  // Persist the reservation before work. Here a completed review took 18 minutes.
  const next = settleOpportunity(turn.state,'run-1',{minutes:18})
  const result = {...study, reservation:'run-1', success:false,
    at:'2027-01-09T11:00:00Z', evidence:'independent-register-2'}
  console.log(reviewPredictions(next.reservations,[result],result.at))
}
```

Call `planOpportunities(request)` with `resources` in the request for a dry run.
Use one common decision unit for benefit, learning, avoidedLoss, sharedBenefit,
harm, waitValue and each resource's price per unit. The comparison adds expected
benefit (probability times benefit), learning, shared benefit and avoided loss,
then subtracts harm and resource cost. Treat estimates as hypotheses. Protect
commitments in resource limits before discretionary selection. Keep cash in
integer minor units and track future service capacity separately. Any missing grant
or resource excludes the option. Supply optional availableAt and expiresAt times.
The result retains rejected options and reasons, including the value of waiting.

If a second queue can own the same work, include its live `pending` list in the
request. Each entry supplies project, experiment and subject. Planning and reservation
both exclude these entries. Reservation also checks unsettled work in its own ledger.
Include the other queue’s resource commitments in the host’s resource totals once.

Pass trusted history entries with id, project, experiment, subject, at, disposition
and optional revisitAt. Pending, unchanged and closed experiments stay parked
across question rewrites until the specified time, a later open decision or a
new subject. Give each experiment a stable ID and each input or cohort a distinct
subject. Use the same subject for repeated checks of an unchanged artifact.

These functions are pure. Read, reserve and persist inside one exclusive transaction
per shared pool. Recheck permissions and acquire the owning queue claim before
execution. Settle known unused work at zero and retain unresolved reservations
across restarts. Record actual overruns. Never interpret an estimate as authority to
spend, send or land. Compare prediction errors only among comparable outcomes.
Review unresolved predictions on their due dates. Supply independently checked,
dated levels to `outcomeHistory` in @mnmx/engine with a stable project, goal,
measure, version, unit and cohort. Each sample adds an id, at, evidence, subject,
value (null for unknown), optional eligible denominator and optional note.
This review is advisory and leaves signed check and submit decisions intact.

For automatic operation call `pursueOpportunity({id, discover, transact, execute, verify})`
at each scheduled wake. Use a stable run id. The trusted host supplies a fresh
request from `discover()` and an exclusive `transact(update)` which passes its latest
ledger to update, durably commits the returned state and returns the result field.
The owner runs `execute(choice, id)` under its normal claim and returns a receipt
including actual usage. A separate runner calls `verify(choice, receipt, id)` and
returns a verdict (pass, fail or unknown) and evidence locator. Never let a worker
set its own grants or self-certify a change. Keep the plan and the outcome separate.
On reconcile, inspect the original owner receipt and settle the reserved id once.
A new wake can work on independent experiments in the remaining budget.

## Review project direction

Use a direction review when the work queue looks healthy but the product may
still disappoint someone. A host can schedule it at a meaningful checkpoint,
including when no assignment is available. Supply the full goal tree, including
inherited requirements. Give a fresh reader only the actual product or a safe
sample. Keep the reader independent from the maker. Its answer is an observation
of that reader, never a substitute for measured customer behavior.

```js
import {reviewDirection} from '@mnmx/harness'
const result = await reviewDirection({
  project:'library', asOf:'2027-01-10T09:00:00Z',
  goals:[{id:'access',statement:'Residents can borrow the books they want'}],
  observations:[{id:'desk',at:'2027-01-09T17:00:00Z',text:'98% of submitted requests were filled'}],
  artifact:'Search the library catalog',
  history:[{key:'access',kind:'decision',at:'2026-11-12T18:00:00Z',
    principle:'Include people who leave before requesting a book',source:'board minutes'}]
}, {
  read: async artifact => 'I could not tell how to request an unlisted title',
  review: async brief => ({
    kind:'investigate', reference:'desk', question:'How many searches end empty?',
    gap:'The desk only counts submitted requests', alternative:'Buy more popular titles',
    action:'Compare anonymous unsuccessful searches with the request log',
    check:'An independent librarian recounts one day', stop:'One branch, one day',
    revisit:'When the next weekly sample arrives', proposedGoal:'Measure access before checkout'
  })
})
console.log(result.proposal)
```

Replace the example callbacks with separate readers, human or automated.
Without a reader or a recorded first impression, the brief records an unknown.
Use `directionBrief(input)` and `checkDirection(brief, reply)` to split the review
across processes. Cite an observation in `reference`. A proposal may advance,
investigate, evaluate, explore, recover or wait. Compare it with the current
plan through the owner's normal workflow. No proposal grants authority, edits
goals or relaxes checks. Only the host can approve a new direction.

Keep reviewed preferences in private history. Entries have a stable key,
source, zoned time, principle and optional project scope. Use decision,
correction or withdrawal for a deliberate change. Suggestions are ignored.
Use a distinct key for each independent preference. A later change supersedes the
same key. Never import raw conversations as policy. Supply only permitted,
redacted material and keep receipts and evaluation answers private.

### Test the premise behind a plan

For routine reviews set `reviewPremise: 'compact'`. This replaces the longer
checklist with three questions about the original concern, assumptions introduced
by the worker and the best next action. The usual reply format stays the same.
Use the gap field to state the assumption and the observed discrepancy. If
there is no discrepancy, follow through on the outstanding commitment.

Set `reviewPremise: true` in the input to `directionBrief` or `reviewDirection`
when continuing the current plan deserves scrutiny. The brief adds questions
and a JSON schema in `brief.premise`. The reviewer names the assumption, gives
a plausible counterexample and separates that possibility from the observed
basis for the decision. Flag a suggested plan with `proposal: true` on its
observation to exclude it from the admissible references.

For example, a library might have enough books to serve every neighborhood
and still leave most households unable to collect their holds.

```js
import {premiseDecision} from '@mnmx/harness'

const result = premiseDecision(['loans'], {
  reference:'loans',
  assumption:'More copies would shorten the time until a reader gets a book',
  counterexample:'A book could sit uncollected because pickup hours overlap work',
  basis:'The loan report counts reservations but omits pickup times',
  verdict:'unknown',
  keep:'Order copies for the titles with the longest queues',
  change:'Test an evening pickup window at the busiest branch',
  test:'Compare time waiting for stock with time waiting for pickup'
})
console.log(result.action) // Compare time waiting for stock with time waiting for pickup
```

With `checkDirection`, put the object above in `reply.premise` and supply
`kind`, `question`, `gap`, `check`, `stop`, `revisit` and any proposed goal as usual.
The harness derives the reference, action and alternative. A supported
assumption selects `keep`, a contradicted one selects `change`, and an unknown
selects `test`. An unknown limits the recommendation to investigation,
evaluation or waiting. Waiting never starts the selected action. The host
must still verify the citation and decide whether the proposed test is useful
and permitted. Validation checks the reference and structure. It cannot
establish that a model interpreted an observation correctly.

### Check anticipation against a previous decision

`directionTrialPackets(cases, history)` produces a baseline and a guided prompt
per case. Supply id, project, cutoff and an ordered evidence list of
`{id, at, request, result}` pairs completed before the decision. Use excerpts
available then. Exclude later summaries, filenames that give away the answer,
current code, and the decision itself. The helper rejects late evidence, filters
preferences by time, and projects only the two message fields into the prompts.
It cannot detect a future fact pasted inside an earlier excerpt.

Use separate stateless calls with the same model and settings, no tools and no
shared memory. Randomly assign methods to A and B per case and save the assignment
before prediction. Freeze both answers before revealing the next intervention.
Grade anonymously with 2 for the same concrete action, 1 for the same problem
with a different action, and 0 for unrelated advice or a missing prediction.
Pass `[{id, project, arms:{A:'direction', B:'baseline'}}]` and
`[{id, A:2, B:1, reason:'Only A investigated abandoned searches'}]` to
`scoreDirectionTrial`. Report misses, coverage, ties and regressions as well as
exact matches. Keep examples that informed the design separate from new tests.
Agreement with an operator and effectiveness for users are different questions.

For a comparison with the previous guided method use
`directionTrialPackets(cases, history, {comparePremises:true})`. In this mode
`baseline` is the original guided prompt. The new `direction` prompt requests
structured JSON. Use `premiseDecision(pair.references, parsedReply).action`
as the only forecast from that arm. Keep the alternatives and assignment key
out of the grading packet. Count an invalid answer as a miss. Report the cost
of both arms and separate changes of premise from ordinary follow-through.
Use `{comparePremises:'compact'}` to compare the earlier guided method with
the short check. Both replies in this comparison are plain requests.

`directionAllocation({delivery:3, discovery:1}, [{id:'one',kind:'delivery',cost:2}])`
reports relative shares and deficits with host-defined categories. Use consistent
cost units and label estimates. Compare underfunded work only when it is useful
and eligible. A shortfall never creates an obligation to spend.

### Compare the product with the work it receives

A host can run a low-cost receipt check on every decision, schedule independent
use on another clock and occasionally reconsider the portfolio. These helpers
are optional and make no claims, model calls, writes or allocation changes.

1. For each independent review supply a job to
   `planReviews({asOf, jobs, slots, budget})`. Jobs have a unique `id`,
   `everyHours`, `retryHours`, `cost` and optional zoned timestamps
   `completedAt`, `attemptedAt`, `changedAt` and `leasedUntil`. An observed
   change can bring a review forward. Slots include running leases. Budget
   is the remaining allowance in one host-defined unit. Atomically reserve
   selected jobs at the host, rechecking available capacity before launch.
2. Exercise an authorized surface with disposable data. Send only
   `productExperience({task, version, steps: [{action, result}]})` to a
   separate reader without access to history, priorities or tools. Redact
   sensitive content first. Treat even visible output as untrusted data.
   Record `productFinding(experience, {step: 1, expected, impact, status})`
   with the original trace, date and reviewer identity before opening
   selection history. Status is blocked, friction, clear or unknown. A
   model reading a trace cannot establish independent customer success.
3. Call `reviewEffort({projects, since, asOf, receipts})` with all project
   IDs and unique receipts such as
   `{id, project, at, result, route, topic, usage: {minutes: 5}}`. The
   interval is open at the start and closed at the end. Supply actual
   topics when known. Missing routes and topics have a null name. Read
   measured counts alongside totals. Missing meters stay unknown. Avoid
   summing overlapping units or equating attempts with impact.
4. Supply the dated finding and effort as observations to `directionBrief`.
   Compare the most consequential gap with the work absorbing capacity,
   including failed work. Explain what to keep, replace or test, how to
   protect prior commitments and when to check the effect in fresh use.
   Record the later decision and observed outcome separately.

### Recover work before repeating it

`reviewRetries({since, asOf, attempts, threshold, delayHours, maxHours, costLimit})`
groups attempts by stable project and subject across revisions and providers.
Each attempt names a unique `id`, zoned `at`, `project`, `subject` and
`result` (held, failed, unchanged or resolved). Set resolved only when
the owner has settled that work. Pass optional `base`, `candidate`,
`checked`, `baseline` and measured `cost` in one consistent unit.
An unmetered attempt counts toward retries and has unknown cost.

The latest checked candidate, incomplete candidate and baseline remain
separate. Inspect their actual scope, disposition and applicability before
reusing them. No result here approves an edit or proves user benefit.
After two unresolved attempts, the suggested pause is six hours, doubling
up to 48 hours. Hosts can change these limits or trigger an earlier pause
with a cost limit. An explicit repair, new evidence or a new task can
advance independently. A new commit alone does not settle an old failure.

`mnmx loop --status` includes recent recovery advice. Parallel selection
prefers other available assignments while a repeated failure cools down,
including on a selector fallback. Ordered queues, explicit goals, manual
recovery and the engine's claim checks keep their existing authority.
For interrupted implementations with a retained checkout, a blocked turn
can include counts of tracked changes and untracked files. Inspect that
worktree privately before starting again. The loop's own commit of its settings is not counted.
The harness does not commit these files or send their contents to selection.
