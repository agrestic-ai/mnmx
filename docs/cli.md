# mnmx command line

The optional `mnmx` executable calls an engine supplied by your project.
For projects with a work queue, it can acquire the next item before a worker starts. The executable ships in `@mnmx/engine` and needs Node.js
22.18 or later. The library API remains available without invoking the CLI.

## Upgrading an existing Agrestic project

Install `@mnmx/engine` and update package imports. Rename `agrestic.config.mjs`
to `mnmx.config.mjs` and `agrestic.lock` to `mnmx.lock`. If the project uses
the local pilot, move `agrestic-pilot` to `mnmx-pilot` in its Git common
directory before running `mnmx init`. Move the whole directory so the pilot
keeps its signing keys and audit repository. Existing project goal IDs and
Git record refs can stay as they are.

## Commands

```text
mnmx --help
mnmx --version
mnmx align [--source codex|claude|pi] [--history-dir PATH] [--since DATE] [--limit N] [--evidence] [--model MODEL] [--codex PATH]
mnmx setup [DIRECTORY] [--dry-run] [--model MODEL] [--codex PATH]
mnmx init [--goals] [--config PATH]
mnmx project create PATH --outcome ID --statement TEXT
mnmx project show
mnmx project tree
mnmx loop [--workers N] [--turns N] [--goal ID]
mnmx loop --status
mnmx pilot init STATE
mnmx pilot record STATE LOCAL_REPO COMMIT RUN pass|fail|unknown
mnmx pilot replay AUDIT.git PUBLIC.json GOAL COMMIT RUN
mnmx claim-next GOAL [--config PATH]
mnmx read GOAL [--config PATH]
mnmx check GOAL [--item ID --claim-token TOKEN] [--config PATH]
mnmx submit GOAL [--item ID --claim-token TOKEN] [--config PATH]
```

## Review goals against project conversations

From the project root, run `mnmx align --evidence` to preview the selected user
messages locally. Run `mnmx align` to send that selection to your authenticated
Codex CLI for a read-only comparison with the project's written goals. The JSON
result includes a Markdown report and a citation index with source, session
file (relative to the provider's history directory), line number and timestamp.
It can also propose initial goals for a project without a goal bundle.

Discovery reads JSONL sessions under `~/.codex/sessions`, `~/.claude/projects`
and `~/.pi/agent/sessions`, honoring `CODEX_HOME`, `CLAUDE_CONFIG_DIR` and
`PI_CODING_AGENT_DIR`. A user turn qualifies when its recorded working
directory is the current project or a descendant. Sessions recorded at other
worktree paths require a review from that worktree. The default selection is
the latest 80 distinct qualifying messages, each capped at 3,000 characters. Use
`--limit N` (1–500) to change the window, or `--source pi --history-dir PATH`
to select one provider's JSONL directory.

For a periodic review, run the same command from the project root in your
scheduler and retain its JSON output. Use `--since` with an ISO timestamp
to review messages from that point onward. Compare the `matched` and
`included` counts to see how much history the report represents. Exact repeats share one
slot, cited at their latest occurrence. The review can recommend surfacing an
existing goal when the queue overlooks it.
Goal edits are a separate decision after reading the report.

## Initialize a project and run parallel loops

With the engine and harness installed in a Git project with a commit, run these commands from the project directory:

```sh
mnmx init
mnmx loop --workers 2
```

This starts up to two workers and waits for both results. You can also run `mnmx loop` independently in multiple terminals or scheduled jobs. Each worker claims one item at a time. Use `mnmx loop --status` to see the current owners, candidate branches, worktrees, verification results, and evidence paths.

Initialization adopts `goals/goals.json` if present. Otherwise it creates two editable starter goals in `mnmx/goals.json` covering ordinary use and regression checks. Edit their statements and acceptance criteria to describe the project. `mnmx init --goals` adds the workflow to an existing project and can be repeated. Project-authored configs and existing goal definitions are preserved.

`mnmx/loop.json` configures the reviewer, builder, `loopCheck` argument array and queue policy. The starter detects a package test script when present. Set `loopCheck` to the project's verification command for other environments. Each implementation also reports its verification. The harness runs the configured check before accepting the candidate. Set up dependencies needed by that command in the worker's environment.

By default each active, dependency-ready goal supplies one queue item with the goal's permanent ID. The parallel policy assigns different items to available workers. For an ordered backlog use `"queueMode":"ordered"`. To run several distinct tasks against one long-lived goal, add entries like these to the config:

```json
"items": [
  {"id":"231","goal":"project.behavior","expects":"Compare the two inspection paths at midnight."},
  {"id":"232","goal":"project.behavior","expects":"Verify the next delivery against that comparison."}
]
```

A loop starts from committed HEAD and snapshots the current loop config and goal bundle. Other uncommitted changes stay in the invoking checkout. Each worker edits a separate Git worktree, reviews only its assigned item, and saves its result on a local `codex/mnmx-…` branch. Review and merge candidate branches through the project's usual process, including verification after integration. The signed queue completion records a finished review turn. Goal proposals, no-action findings, and implemented changes have distinct outcomes.

A successful turn closes its stable item ID even when the item is still listed. Add a new item ID for a follow-up investigation. Failed verification preserves the worker's files and releases its claim for retry. After a local worker crash, a new loop checks its saved claim and process evidence. It reclaims the item once the owner and recorded child processes have exited. Lease expiry permits takeover when liveness cannot be established. The old token is fenced. Linked worktrees share the project queue through their common Git directory. Independent clones have independent stores.

`mnmx loop` defaults to one turn. `--turns N` sets a maximum per worker. Ordered queues allow one worker at a time, including when more workers are requested. Exit 0 means completed or empty, exit 1 means held or pending verification, and a blocked implementation exits 2. Projects can register scoped verifiers, declare hardware requirements, and disable desktop checks across workers. See the [shared verification configuration](../packages/harness/README.md#shared-verification-for-initialized-queues). The initialized workflow also runs through `mnmx-harness loop --turns N` with automatic config discovery. Projects without initialized loop configuration retain their standalone single-checkout workflow. An initialized project directs older loop invocations to its shared config before dispatch.

## Give a subproject its own outcome

Start in an initialized Git project. For example, AntFarm's product goals could describe a worker carrying food from a Flamengo street to its nest. Marketing owns the promise shown to players. The trailer team owns a cut that makes that interaction visible. Create the two projects from their respective parents.

```sh
mnmx project create marketing --outcome antfarm.marketing \
  --statement "Players can see what makes AntFarm worth exploring."
cd marketing
mnmx project create trailer --outcome antfarm.trailer \
  --statement "Deliver a five-minute trailer that follows a worker from street to nest."
cd trailer
mnmx project show
```

Edit the trailer's `mnmx/goals.json` to specify what the viewer should actually see. For example, require the script to name the street-to-nest sequence, the recorded footage to show a change in food availability, and an independent viewer to describe its effect on the colony. Record which cut changed after the screening. Those criteria give the team a stopping point even as the game continues to evolve.

Run `mnmx loop` in the trailer directory to work on that outcome. Each subproject uses its own queue, work directory, verifier configuration and review history. Ancestor goal statements and acceptance criteria guide review of the local deliverable. An inherited goal keeps its original ID and owner. Keep IDs unique along each parent chain. An explicit mechanical hold on an ancestor goal also reaches the child's goal graph. A signed loop receipt records completion of the assigned review turn. A goal's mechanical certification requires the evidence its own engine policy specifies.

The child links to its parent through `parent` in `mnmx/loop.json`. The path is relative to the child project directory and points to an initialized ancestor in the same Git worktree. Use a relative bundle path and direct files for each level's controls so they resolve in a worker's checkout. The `outcome` field names a goal in the child's own bundle. A root project can also name an outcome. Commit the child files alongside the product goals to share the hierarchy with another checkout.

When the team accepts the trailer, set its outcome goal's `state` to `"finished"`. Use `"stopped"` for a canceled deliverable. A project can dispatch work while its outcome and each named ancestor outcome are active. A new trailer can have its own directory, outcome and queue history.

Run `mnmx project tree` from the product root to see Marketing, its trailer, and neighboring projects with their outcome states. Discovery uses the checkout's tracked and non-ignored files and follows explicit parent links. A tree rooted at Marketing shows its own branch. Inside a leaf, `mnmx project show` displays the full ancestry and local items eligible under the current definitions. Use `mnmx loop --status` for claims and recorded runs.

Projects that already define goals in JavaScript can compose their existing catalog directly. [JavaScript catalog example](harness.md#compose-an-existing-catalog-for-a-deliverable)

## Claim the next queue item

Run `mnmx claim-next GOAL` **before dispatching work**. Configure manual runs and scheduled jobs to use the same queue-owning goal, ordering, and Git-backed audit store. Separate clones with independent audit stores coordinate independently. Each item needs a permanent string ID. mnmx derives the Git claim scope from its hash, so issue IDs containing slashes are supported. Preserve that ID when its wording, priority or position changes.

The project adapter supplies `queue(goal)`. It can read eligible entries from an existing ledger, issue tracker or project file in priority order. For example, a project using the starter from `mnmx init` can add this to its config:

```js
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export default ({localPilot}) => {
  const pilot = localPilot(fileURLToPath(new URL('.', import.meta.url)));
  return {
    ...pilot,
    queue(goal) {
      if (goal !== 'demo') throw Error('Unknown queue');
      const items = JSON.parse(readFileSync(new URL('./work-items.json', import.meta.url), 'utf8'));
      return {goal, items, actor: pilot.actor, why: 'Verify the next project task',
        worker: process.env.WORKER_ID ?? 'local', ttlHours: 2};
    },
  };
};
```

A matching `work-items.json` could contain:

```json
[
  {"id":"231","expects":"Verify the midnight theater divergence"},
  {"id":"232","expects":"Verify the following delivery"}
]
```

Only `status: "claimed"` exits 0 and authorizes starting the returned item. Save its `item.id` and `token`. In the default ordered mode, a held first item returns `status: "held"` with the owner, optional worker label, expiration and latest checkpoint when available. Set `mode: "parallel"` in the queue request to skip occupied items. Both `held` and `empty` exit 1. Configuration and execution errors exit 2.

```sh
mnmx check demo --item "$item_id" --claim-token "$token"
mnmx submit demo --item "$item_id" --claim-token "$token"
```

A successful scoped submit atomically records completion and releases the claim. A rejected submission leaves the item held. Keep the project's normal submission checks and use a fresh submission request ID for a changed candidate. The signed completion prevents redispatch even if the project file still lists the item. An expired acquisition can be reclaimed by the next worker. Its old token cannot checkpoint, release, or complete the replacement acquisition.

The equivalent engine API is `engine.claimNext(request)`. Pass its `scope` and `token` as `scope` and `claimToken` on `engine.submit`, or as `scope` and `token` on `engine.checkpoint` and `engine.release`. Use a shared durable store for concurrent processes.

## JSON mode for agents

Put `--json` first on either executable. Each invocation runs one command.
Use `--json --help` to discover its commands and arguments.

```sh
mnmx --json check demo
mnmx-harness --json run mnmx-harness.json --output runs/first
printf '%s\n' '{"args":["read","demo","--config","project config.mjs"]}' | mnmx --json -
```

With `--json -`, write one UTF-8 JSON object containing only `args` and
close stdin. Each array element is a literal command-line argument, so a
path with spaces fits in one string. Commands use the same working directory,
validation, and side effects as their ordinary CLI equivalents.

Read stdout one line at a time. Each line is a complete JSON object with
`version: 1`. For example, an engine adapter that returns a failing verdict
for `check demo` produces this sequence:

```jsonl
{"version":1,"type":"started","args":["check","demo"]}
{"version":1,"type":"progress","data":{"stage":"load-config","goal":"demo"}}
{"version":1,"type":"progress","data":{"stage":"prepare-submission","goal":"demo"}}
{"version":1,"type":"progress","data":{"stage":"check","goal":"demo"}}
{"version":1,"type":"result","exitCode":1,"result":{"verdict":"fail"}}
```

The terminal event is either `result` with the command's payload or `error`
with a message and exit code 2. An invalid stdin request produces just an
`error` event. A stream that ends before either terminal event is incomplete.
The process exits with the terminal event's `exitCode`. Keep stderr separate
when parsing stdout. Project configs, adapters, and their subprocesses should
write diagnostics to stderr.

Progress events are optional. Harness `run` and `resume` announce the
stages they execute with the run directory and zero-based attempt number.
Critique and loop commands announce agent steps. Clients can ignore unfamiliar
stages and use the terminal event to decide what to do next.

## Set up goal-driven work

Run `mnmx setup` in a project, or `mnmx setup /path/to/project`, to create
or revise its `AGENTS.md`. Setup calls an authenticated local Codex CLI with
`gpt-6.1-sol` by default. Sol inspects the project's existing guidance, goals,
checks and harness configuration in a read-only sandbox and returns a complete
document. Its instructions preserve project conventions, establish acceptance
criteria before implementation, and guide independent verification and harness
run/resume/report usage. Missing harness pieces are described as next steps.

The command writes the returned document after validating the response and
checking that the original instructions have not changed during the agent call.
An existing lowercase `agents.md` is updated in place; multiple casing variants
or a symlink are refused. Identical returned content leaves the file untouched.
Review the resulting diff as you would any agent-authored guidance.

`--dry-run` returns the proposed `content` in JSON without writing it (it still
calls the model). `--model MODEL` selects another model and `--codex PATH`
selects the executable. Normal output includes `path`, `status`
(`created`, `updated`, or `unchanged`), `model`, and `summary`. Setup requires an
existing target directory, may make a billable model call, and times out after
ten minutes. Agent failure or invalid output leaves the original file intact.
It does not install dependencies, create goals or harness configuration, run a
build, or load `mnmx.config.mjs`. `--config` applies to engine commands only.

See the [standalone harness guide](standalone-harness.md) for installation and
configuration.

## Engine commands

Run `init` in a Git project with a commit. It writes a non-overwriting config
at `./mnmx.config.mjs` (or `--config PATH`) and keeps the starter's
audit repository and identities under the common Git directory. Configs
created by earlier versions are executable project files and continue to use
their original behavior. Use a fresh config path to try the durable starter.

`read demo` reads signed history. `check demo` previews a decision and
`submit demo` records it in the audit repository. Both evaluate the committed
HEAD of the config's repository in a clean checkout. See the [pilot guide](pilot.md)
for test prerequisites, recovery with public keys and observation-mode CI.

## Project configuration

The config is trusted executable JavaScript. Its default export is an adapter
object or an async factory receiving the complete mnmx API. The generated
`mnmx.config.mjs` is a runnable example of the factory form. The returned
adapter has `engine` and, for writes, an async `submission(goalId)` function
that prepares an engine request for that exact goal. In production, this
function should prepare the candidate, run independent checks on that state,
and return the base, change, actor, reason, and candidate-bound attestations.
The `engine` must implement `read`, `check`, and `submit`.
`submission(goalId)` is needed for `check` and
`submit`, and its returned request must target that goal exactly. A `read`
does not call `submission`. The CLI writes results as JSON to stdout. A
passing check or landed submission exits 0; a failed or unknown check, or
rejected submission, exits 1; usage, config, or execution errors exit 2.

For a durable integration, use a bare or server-side git repository with
`GitStore`, retained signer keys, trusted runner and operator public keys, and
evidence bound to the exact candidate hash. `check` previews; only an explicit
`submit` can attempt to land. The engine may record a rejection. See the
[harness guide](harness.md) for claims, attestation, and policy reloads.

Because the config is code, run only one you trust. The CLI does not supply
credentials, trusted people, a runner, or an automatic approval path.
