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

If your shell does not find `mnmx`, type `npx --no-install mnmx` in its place. That works after an install in your project.

```text
mnmx --help
mnmx --version
mnmx reading FILE --intent FILE [--revise | --playback | --audio-model NAME] [--audio-url URL] [--mute] [--from RUN] [--title TITLE] [--ffmpeg PATH] [--model MODEL] [--codex PATH]
mnmx reading --record RUN --response FILE [--model MODEL] [--codex PATH]
mnmx reading --compare RUN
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
mnmx pilot runs AUDIT.git PUBLIC.json GOAL COMMIT
mnmx pilot replay AUDIT.git PUBLIC.json GOAL COMMIT RUN
mnmx claim-next GOAL [--config PATH]
mnmx read GOAL [--config PATH]
mnmx check GOAL [--item ID --claim-token TOKEN] [--config PATH]
mnmx submit GOAL [--item ID --claim-token TOKEN] [--config PATH]
```

## Find out what a reader takes away

Write a private account of the intended audience, the experience or inference you care about, and anything you want readers to interpret for themselves. From the project directory, run:

```sh
mnmx reading README.md --intent /path/to/creator-intent.txt
```

The command uses your authenticated Codex CLI. Each reader gets the title (the filename), the full UTF-8 text, and the same open question in a fresh session. A separate session compares the saved first reading with the creator’s account, cites the passages involved, and proposes exact edits and a prediction. The default prints the reading and proposals. To carry a screening through revision, include `--revise` from the start:

```sh
mnmx reading README.md --intent /path/to/creator-intent.txt --revise
```

When the comparison proposes a change, another fresh reader encounters the edited text. A final session assesses the prediction against both readings. After those steps succeed, the command replaces the original file if it still matches the screened source. Review the assessment and diff to decide whether to keep the edit. To continue from a previous reading, add `--from RUN` with the earlier run directory. This carries the exact saved response forward when the text and title still match. Every changed candidate gets a fresh reader.

### Screen a film, image, or recording

```sh
mnmx reading film.mp4 --title "Table for Two" --intent intent.txt
mnmx reading poster.png --intent intent.txt
mnmx reading song.wav --intent intent.txt
```

For a PNG or JPEG, the fresh Codex session receives the image itself. FFmpeg decodes BMP and TIFF images and samples MP4, MOV, WebM, MKV and AVI video. Install FFmpeg on PATH or pass `--ffmpeg PATH`. The video reader receives chronological contact sheets with up to 144 frames. The manifest records the presentation time of every frame, the layout and the SHA-256 of each attachment. This screening covers sampled pictures and visible titles. Sound, continuous motion and moments between samples remain open.

### Use a model that can hear the soundtrack

Start an audio- and image-capable llama.cpp server on the same machine. This example uses Gemma 4 E4B. The first launch downloads the weights and multimodal projector.

```sh
llama serve -hf unsloth/gemma-4-E4B-it-GGUF:Q4_K_M --alias mnmx-audio --host 127.0.0.1 --port 9931 -c 32768 -np 1 --reasoning off
```

In the project directory, run either a film screening or an audio-only reading.

```sh
mnmx reading film.mp4 --intent intent.txt --audio-model mnmx-audio
mnmx reading song.wav --intent intent.txt --audio-model mnmx-audio
```

The reader receives the decoded first audio stream as chronological chunks of up to 24 seconds, downmixed to 16 kHz mono PCM. Video includes the same timestamped picture samples as the visual workflow. This mode accepts up to ten minutes of decoded audio per run. Pictures are sampled and stereo placement is lost. The receipt preserves the source digest, picture hashes, WAV hashes, exact sample-derived ranges and the model response. Each local model request starts a separate conversation. Only the second request includes the creator’s account. If that comparison is interrupted, run `mnmx reading --compare RUN` to retry from the saved observation. The new comparison links to the original screening.

For a matched picture-only control, repeat the film command with `--mute`, using the same title, file, server and model. Compare the two verbatim first readings, then check any claimed cues against the actual edit. A timestamp in the delivery record identifies supplied media. The model’s description is a qualitative observation and can be wrong. Use `--audio-url http://127.0.0.1:PORT/v1` to select another loopback server with the same chat completions interface and native `input_audio` support. [Gemma audio understanding](https://gemma.ai/get-started/capabilities/audio/) · [llama.cpp multimodal support](https://github.com/ggml-org/llama.cpp/tree/master/tools/mtmd)

### Collect a playback response

For listening or continuous viewing, select `--playback`. Audio files (including WAV, MP3, M4A, Ogg and FLAC) and GIF, WebP, APNG, AVIF and SVG images use playback by default. Open the returned `index.html` in a browser that supports the file’s codec. Share only its `public/` folder with a fresh viewer. It contains the byte-identical media, public title and open screening question. The run directory also contains the **private creator intent**.

```sh
mnmx reading film.mp4 --title "Table for Two" --intent intent.txt --playback
mnmx reading --record RUN --response screening-response.json
```

The viewer saves their first reading before the exposure questions appear, then downloads the response. The page records played ranges when the reading was saved and at download, along with rate, volume and mute events. The viewer separately records which portions they actually saw and heard. Entering an unmuted interval establishes a player setting. The viewer supplies the evidence of listening. The record command checks the media digest, saves the response in a new run, and sends the reading and private intent to the Codex comparison session. You can collect multiple independent responses from the same public packet.

The comparison can propose an edit and predict what another viewer will infer. Render that revision in your editor and screen the new file using `--from PREVIOUS_REVIEW_RUN` with the same public title. The new viewer receives only the new artifact. The comparison sees the previous prediction after the independent reading is saved. Automatic `--revise` operates on text.

Keep the returned directories under `.mnmx/readings/` local when the intent is private. They retain the screened artifact identity, model requests, verbatim responses and comparison.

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
npx --no-install mnmx init
```

Commit the files it names before you run the loop. Otherwise Git refuses to merge the finished branch over them. For the same reason, commit every later edit to `mnmx/loop.json` or the goals file before a loop. Then start two workers:

```sh
npx --no-install mnmx loop --workers 2
```

A turn usually takes 2 to 20 minutes. In a terminal you see each step as it starts and a summary at the end: what changed, whether your check passed, where to see the change and what to do next. The summary names the file with the full JSON report. When you pipe the output, you get the JSON on standard output.

If you used `mnmx-harness.json` before, copy the settings that `mnmx init` names, such as `agents`, `loopCheck`, `limits` and `maxRepairs`, into `mnmx/loop.json`, and any goals written in it into the goals file that `mnmx init` names. After `mnmx init` the loop reads only `mnmx/loop.json` and that goals file. `mnmx-harness run` still reads `mnmx-harness.json`.

When a parallel queue has several available items and uses a Codex reviewer, the reviewer first compares their effects across the project. It records the limiting goal, an alternative, risks and an assessment for each goal. The engine rechecks availability when claiming work. An ordered queue, a supplied goal or an existing claim keeps its scope. A failed comparison or a tight session limit leaves queue order in place and records the reason. Custom command adapters keep their queue policy.

Review, planning, implementation and repair receive a project goal index, the full applicable catalog and inherited direction where present. Consider improvements to the weakest important outcomes, shared dependencies and regressions. Claims and evidence still apply only to the work actually verified.

For a specific question, use `mnmx loop --goal GOAL --focus "Check the missed transition and test its boundary"`. The reviewer, planner and builder receive the suggestion. The queue assignment and required checks stay unchanged.

A coordinator that can run a native check may describe it with `--host-check "Unreal food fate suite"`. If the builder needs that environment, MNMX preserves the patch and returns an unverified turn for the coordinator. The description is never executed. The coordinator owns the independent check and its receipt.

The two-worker example starts up to two workers and waits for both results. You can also run `mnmx loop` independently in multiple terminals or scheduled jobs. Each worker claims one item at a time. Use `mnmx loop --status` to see the current owners, candidate branches, worktrees, verification results, and evidence paths.

Initialization adopts `goals/goals.json` if present. Otherwise it creates two editable starter goals in `mnmx/goals.json` covering ordinary use and regression checks. Edit their statements and acceptance criteria to describe the project. `mnmx init --goals` adds the workflow to an existing project and can be repeated. Project-authored configs and existing goal definitions are preserved.

`mnmx/loop.json` configures the reviewer, builder, `loopCheck` argument array and queue policy. The starter detects a package test script when present. Set `loopCheck` to the project's verification command for other environments. Each implementation also reports its verification. The harness runs the configured check before accepting the candidate. Set up dependencies needed by that command in the worker's environment.

By default each active, dependency-ready goal supplies one queue item with the goal's permanent ID. The parallel policy assigns different items to available workers. For an ordered backlog use `"queueMode":"ordered"`. To run several distinct tasks against one long-lived goal, add entries like these to the config:

```json
"items": [
  {"id":"231","goal":"project.behavior","expects":"Compare the two inspection paths at midnight."},
  {"id":"232","goal":"project.behavior","expects":"Verify the next delivery against that comparison."}
]
```

A loop starts from committed HEAD and snapshots the current loop config and goal bundle. Other uncommitted changes stay in the invoking checkout. Each worker edits a separate Git worktree, reviews only its assigned item, and saves its result on a local `mnmx/…` branch. Worktrees are in `.mnmx/worktrees` at the top of the checkout. Git ignores that folder. If a tool searches your whole project, such as a linter, tell it to skip `.mnmx`. Review and merge the saved commit through the project's usual process, then verify the result. Before cleanup, check that the worker's branch is still checked out in its worktree at the saved commit with no new edits. If so, remove the worktree with `git worktree remove .mnmx/worktrees/NAME`, then the branch with `git branch -d BRANCH`. The summary gives these commands with the names filled in. If you start loops from a linked worktree, look in its `.mnmx/worktrees` before you remove it, because Git deletes that folder without asking. Unfinished edits of a stopped turn there are also saved as a patch. The summary gives the commands that bring them back. Files in a nested Git repository are not in the patch. The signed queue completion records a finished review turn. Goal proposals, no-action findings, and implemented changes have distinct outcomes.

A successful turn closes its stable item ID even when the item is still listed. To review a goal again, add an item with a new ID under `items` in `mnmx/loop.json` and commit the file, for example `{"id": "new-id", "goal": "goal-id", "expects": "What should be true"}`. When `items` is set, the loop works only on the items in that list. Failed verification preserves the worker's files and releases its claim for retry. After a local worker crash, a new loop checks its saved claim and process evidence. It reclaims the item once the owner and recorded child processes have exited. Lease expiry permits takeover when liveness cannot be established. The old token is fenced. Linked worktrees share the project queue through their common Git directory. Independent clones have independent stores.

`mnmx loop` defaults to one turn. `--turns N` sets a maximum per worker. Ordered queues allow one worker at a time, including when more workers are requested. Exit 0 means completed or empty, exit 1 means held or pending verification, and a blocked implementation exits 2. Projects can register scoped verifiers, declare hardware requirements, and disable desktop checks across workers. See the [shared verification configuration](../packages/harness/README.md#shared-verification-for-initialized-queues). The initialized workflow also runs through `mnmx-harness loop --turns N` with automatic config discovery. Projects without initialized loop configuration retain their standalone single-checkout workflow. An initialized project directs older loop invocations to its shared config before dispatch.

### Find a saved turn and check your branch

After `mnmx init`, run this in the project where you started the turn. It reads the history without starting a worker.

```sh
npx --no-install mnmx loop --status
```

Find the attempt by `started` under `runs`. Within that run, look in `turns` for your `item.id`. A later attempt marked `held` can have no turns of its own. If the run was `interrupted` or a check left the turn `blocked`, inspect its `worktree` for unfinished edits. Keep that folder until you have saved what you need. Running `mnmx loop` again can start a new turn in another worktree.

For an `implemented` turn, read the checks in the report. The worker's branch can move. To review the saved change in your usual checkout, replace BASE with the full `base` ID and HASH with the full `candidate` ID from that turn.

```sh
git diff BASE...HASH
git branch --contains HASH
```

Git lists local branches that include the commit. A `*` beside your branch means the commit is in its history. If your branch is absent, check that your clone has the complete history. A squash merge can bring in the same edits under a different ID. If Git cannot find the commit, confirm the ID and the repository before drawing a conclusion.

If you choose to merge that commit, give `git merge` the same candidate ID. Later edits can undo a change. Run your checks on the branch you intend to ship and confirm publication separately.

### Supervised loop commands

`mnmx-harness loop start PROFILE --supervised` issues one stage at a time. Answer it with `loop respond RUN --from FILE`, or let `loop continue RUN --driver HANDLER` call a handler for each stage. After a run ends `implemented`, `loop apply RUN [--to DIR]` copies the candidate into the project if its files still match the run's baseline, and `loop land RUN --commit SHA` records whether that commit matches the candidate. `loop next-goal [PROFILE] [--project DIR]` prints the order in which a start without `--goal` takes goals: never reviewed, then longest since review. Handoffs carry the goal's open items from earlier runs as `history`, and a profile's `evidence` commands run at start and register as `evidence:ID` artifacts. `loop template RUN` prints a blank answer for the open stage. `loop prune [--keep-days N]` removes the bulky copies of finished runs older than N days (default 7). `loop doctor PROFILE --driver HANDLER` probes a handler. `mnmx-harness loop doctor mnmx-harness.json` checks the settings file of an ordinary loop, and `mnmx-harness doctor` is for `mnmx-harness run`. After independent checks pass, a read-only `acceptance` stage has a reviewer read the candidate against the goal's criteria and the plan action. Findings go to the builder as a repair, and the run ends `blocked` if repairs run out. Set `"acceptanceReview": false` in the profile to skip it. A plan action may carry a `check` command that must fail on the unchanged project and pass on the candidate. The receipt records each result under `planChecks`. See the [harness README](../packages/harness/README.md) for the handler contract, usage reporting and receipt fields.

## Give a subproject its own outcome

Start in an initialized Git project. For example, AntFarm's product goals could describe a worker carrying food from a Flamengo street to its nest. Marketing owns the promise shown to players. The trailer team owns a cut that makes that interaction visible. Create the two projects from their respective parents.

```sh
npx --no-install mnmx project create marketing --outcome antfarm.marketing \
  --statement "Players can see what makes AntFarm worth exploring."
cd marketing
npx --no-install mnmx project create trailer --outcome antfarm.trailer \
  --statement "Deliver a five-minute trailer that follows a worker from street to nest."
cd trailer
npx --no-install mnmx project show
```

Edit the trailer's `mnmx/goals.json` to specify what the viewer should actually see. For example, require the script to name the street-to-nest sequence, the recorded footage to show a change in food availability, and an independent viewer to describe its effect on the colony. Record which cut changed after the screening. Those criteria give the team a stopping point even as the game continues to evolve.

Run `mnmx loop` in the trailer directory to work on that outcome. Each subproject uses its own queue, work directory, verifier configuration and review history. Ancestor goal statements and acceptance criteria guide review of the local deliverable. An inherited goal keeps its original ID and owner. Keep IDs unique along each parent chain. An explicit mechanical hold on an ancestor goal also reaches the child's goal graph. A signed loop receipt records completion of the assigned review turn. A goal's mechanical certification requires the evidence its own engine policy specifies.

The child links to its parent through `parent` in `mnmx/loop.json`. The path is relative to the child project directory and points to an initialized ancestor in the same Git worktree. Use a relative bundle path and direct files for each level's controls so they resolve in a worker's checkout. The `outcome` field names a goal in the child's own bundle. A root project can also name an outcome. Commit the child files alongside the product goals before you run its loop.

A new subproject gets a copy of its parent's `agents`, `limits`, `maxRepairs` and `agentTimeoutMs`. Later changes to the parent do not change it. If you use your own command as an agent, it runs in the subproject's folder, so check any relative path in it. The parent's `loopCheck` is not copied, because it was written for another folder. Set one in the subproject's `mnmx/loop.json`. The reviewer reads only the subproject's own files, so put what it needs to know in the subproject.

When the team accepts the trailer, set its outcome goal's `state` to `"finished"`. Use `"stopped"` for a canceled deliverable. A project can dispatch work while its outcome and each named ancestor outcome are active. A new trailer can have its own directory, outcome and queue history.

Run `mnmx project tree` from the product root to see Marketing, its trailer, and neighboring projects with their outcome states. Discovery uses the checkout's tracked and non-ignored files and follows explicit parent links. A tree rooted at Marketing shows its own branch. Inside a leaf, `mnmx project show` displays the full ancestry, the agent settings, and which local items are eligible or finished. Use `mnmx loop --status` for claims and recorded runs.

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
`gpt-6.3-astra` by default. The same default applies to `mnmx align` and
Codex sessions in `mnmx reading`. Use `--model MODEL` to override it.
For soundtrack reviews, `--audio-model NAME` selects a separate local model
for both reading and comparison and cannot be combined with `--model`.

Astra inspects the project's existing guidance, goals,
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

In the starter, `read demo` shows the newest saved decision in `latest`.
Compare its request ID with the full commit you checked out. Reading history
runs no tests. Both `check demo` and `submit demo` test committed HEAD in a
clean checkout, even if you have unsaved or uncommitted changes.

`init` and `project show` also report `pilot.pending.tracked`, the count of
tracked files with staged or unstaged edits. It excludes untracked files and
submodules. A file with both kinds of edits counts once, even if they cancel
each other out. If Git cannot report the count, the value is `null`.
Review staged changes with `git diff --cached` and unstaged changes with
`git diff`. The starter omits filenames and file contents from this report.

The check runs `npm test`. Without an npm test script in the commit its answer is
`unknown`, and `reason` says what to do. The loop does not use this check. It
runs `loopCheck`, which can be any command.

Use `check demo` for a fresh preview. It saves no decision. On submit,
`"replayed": false` means this call recorded a decision. If the same commit
and result already have a decision, submit returns that decision with
`"replayed": true`. The test ran again, but `latest` stays where it was.
See the [pilot guide](pilot.md) for an example and public replay instructions.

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
