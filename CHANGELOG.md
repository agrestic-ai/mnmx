# Changelog

## v0.3.1

Engine 0.3.1 and harness 0.7.1. The fixes are in the harness.

### Check a run without changing it

- If you give `resume` a project folder or a supervised review, it now leaves the files in that folder alone. Earlier versions could overwrite an unrelated `status.json` even when the command failed.
- To inspect a supervised review, use `npx --no-install mnmx-harness loop doctor --run <folder>`. The error message includes the command for your review.
- The loop now rejects misplaced options before starting work. For example, `loop start <profile> --supervised --check` used to start a review. Use `loop doctor <profile> --check` to test the unchanged project.

### Install the pair

Finish any runs started with `mnmx-harness run` and save their reports with the version that started them. Then install both files in one command.

```sh
npm install --save-dev --save-exact https://github.com/agrestic-ai/mnmx/releases/download/v0.3.1/mnmx-engine-0.3.1.tgz https://github.com/agrestic-ai/mnmx/releases/download/v0.3.1/mnmx-harness-0.7.1.tgz
```

## v0.3.0

Engine 0.3.0 and harness 0.7.0. Install both together.

### Claude Code in initialized projects

- After `mnmx init`, a turn with Claude Code can edit files again. Claude Code refuses edits inside `.git`, where the loop kept each turn's worktree. New worktrees are in `.mnmx/worktrees` at the top of your checkout. Git ignores that folder: it has its own `.gitignore`, and the loop adds one line to `.git/info/exclude`.
- The reviewer and the planner can read the evidence files that MNMX tells them to read.
- Token use is reported, also when a session fails. Input includes cached input, as with Codex. A review with `planInputTokenLimit` now makes its plan when it stays under the limit. Before, it always stopped because the token use was unknown.
- When Claude Code refused a tool and the turn ends `blocked`, the reason names the tool and the file. When a session fails, the reason also gives what Claude Code said.

### See what a turn is doing

- In a terminal, `mnmx loop` and `mnmx-harness loop` list each step as it starts, with its goal and the elapsed time. Every minute they say that they are still working.
- At the end they print a short summary: what changed and what it does, whether your check passed and what to do next. The summary replaces the JSON report in a terminal and names the file that holds it. When you pipe the output, you get the JSON as before.
- To keep a change, copy the three commands in the summary: `git merge`, `git worktree remove` and `git branch -d`.
- After `mnmx init`, a finished turn closes its queue item, even if the goal needs more work. The summary says so and shows the item to add. The full report says what the builder left open.
- If you have not set `loopCheck`, the summary shows what the builder says it verified, marked as the builder's own report.
- When the reviewer suggests a change to your goals, the summary shows it and names the file to edit.
- The commit on a finished branch says what changed. The queue item and the goal are in its body.
- File names and agents' answers cannot add lines or send control codes to your terminal in the steps and the summary.
- In `result.json`, the reviewer's claims for a turn that made a change carry `observed: "before the change"`.
- `loop --status` advises you to inspect a worktree only if the turn left unfinished edits and the worktree still exists. `recovery[].worktree` gives its path. Before, it gave a run ID.

### Setting up

- `mnmx init` and `mnmx project create` name the files to commit before you run the loop. Without that commit, Git refuses to merge the finished branch.
- In a terminal, both print only their notes and the next command. When you pipe the output, it is still JSON.
- If `mnmx-harness.json` exists, `mnmx init` names the settings and goals to copy, because the loop now reads `mnmx/loop.json`.
- A new subproject starts with its parent's `agents`, `limits`, `maxRepairs` and `agentTimeoutMs`. Existing subprojects keep their settings. `mnmx project create` says that the reviewer sees only the files in the subproject's folder.
- `mnmx project show` reports `agentSettings`, lists finished items under `queue.finished`, and says how to add the next item.
- When the starter check has no result, `mnmx check demo` and `mnmx submit demo` give the reason and what to do, for example when the project has no npm test script.
- Commands that MNMX tells you to type start with `npx --no-install mnmx`, which works after an install in the project.

### Clearer messages

- A missing, empty or invalid `goals.json` or settings file gives a short message that names the file and the setting. Other common setup mistakes no longer print a stack trace.
- If `loopCheck` is not a list of words, the message names the file and shows your command in the correct form, such as `["python3", "-m", "unittest"]`.
- A name that is almost the name of a setting, also under `agents`, stops the command before an agent starts, for example: `"loopcheck" in mnmx/loop.json is not a setting. Did you mean "loopCheck"?` Other unknown names are allowed, so you can keep notes there. The loop checks the file again before every turn.
- If the program in `loopCheck` is not installed, the loop stops before an agent starts and names the program. `loop doctor` names it too.
- If `goals.json` is missing and the folder holds another file that looks like your goals, the message names it.
- In a terminal, `mnmx` prints errors as plain text. When you pipe the output, they are still JSON.
- When the queue is empty and `mnmx/loop.json` lists its items, the loop names goals that have no item yet.
- `mnmx-harness report` and `resume` say when a run was made with another version of the harness.
- `mnmx-harness doctor` and `loop doctor` say what they are for, and which command to run for an ordinary loop.

### Commit tests in the starter

- If you choose Node with `npx -p node@24`, or another tool folder on `PATH` holds a Node, only that Node goes into the test. Other programs from the same folder stay out. MNMX asks the `node` command which program it starts, so the wrapper scripts that pnpm writes work too.
- MNMX runs a `node` script from a tool folder only if a trial run shows that the script adds no folders to `PATH`, no Node or npm settings and no Node options. Otherwise it uses the Node behind the script, or the Node that runs `mnmx`.
- `mnmx check` no longer stops now and then with "Directory not empty". Git could still be tidying the temporary checkout while MNMX removed it.

### What to check when you upgrade

- New branches are named `mnmx/run-…`, for example `mnmx/run-c3JMWW-1`. They used to start with `codex/mnmx-`. If your project has a branch called `mnmx`, the name starts with `mnmx-` instead. While `mnmx/…` branches exist, Git cannot create a branch called `mnmx`.
- A settings file stops the loop if it has a name that differs from a setting only in capitals, hyphens, underscores, one letter or two swapped letters. Correct or rename it. To keep such a name as a note, begin it with `_`, for example `_loopCheck`.
- If a tool searches your whole project, such as a linter, tell it to skip `.mnmx`.
- If you start loops from a linked worktree, look in its `.mnmx/worktrees` before you remove it. Git deletes that folder without asking. When a turn stops with unfinished edits there, MNMX also saves them as a patch in the main `.git` folder, and the summary gives the two commands that bring them back. The patch cannot hold the files of a Git repository inside the worktree, such as a submodule. The summary names those folders. In v0.2.1 the worktree itself was kept under `.git`.
- Scripts that compare the text of a command that MNMX prints, such as `next`, need the new form, `npx --no-install mnmx loop`.
- When the program in `loopCheck` is missing, a loop without `mnmx init` exits 2 before an agent starts. Before, it exited 1 after the agents had worked.
- After the first run, `.mnmx/loops` and `.mnmx/critiques` no longer show up as untracked files, unless your project already tracks files in them. To keep the review history in Git, empty the `.gitignore` in `.mnmx/critiques`.
- The builder gets a temporary folder for its scratch files. The harness removes it after each attempt.

### Upgrade

```sh
npm install --save-dev --save-exact https://github.com/agrestic-ai/mnmx/releases/download/v0.3.0/mnmx-engine-0.3.0.tgz https://github.com/agrestic-ai/mnmx/releases/download/v0.3.0/mnmx-harness-0.7.0.tgz
```

If you use only the engine, install only the first file. If your own code imports the engine, leave out `--save-dev`. If npm says that it cannot find `@mnmx/engine`, give it both files in one command. Saved decisions, keys, queues, loops and supervised runs from v0.2.1 keep working. Unfinished work from v0.2.1 stays where it is, and `loop --status` still lists it. Finish the runs that you started with `mnmx-harness run` and make their reports before you upgrade, because `report` and `resume` need the version that made the run.

## v0.2.1

Engine 0.2.1 and harness 0.6.1.

### Commit tests in the starter

`mnmx check demo` and `mnmx submit demo` run a commit's own `npm test`. These cases gave a wrong or unclear result:

- A bad commit could pass with a tool or package that it does not have, from another project's `node_modules/.bin` on `PATH`, from `NODE_PATH`, or from a `node_modules` folder above the temporary folder. The first two are now left out of the test. The third stops the check, and the message names the folder.
- When a test fails after folders were left out, the message names them. If the test needs something from one of them, add it to the project's `devDependencies`. A relative `NODE_PATH` entry inside the project, such as `src`, still works.
- When npm cannot start, or a test reaches the five-minute limit, the message says so.

If you choose Node with `npx -p node@24`, the commit is still tested with that Node. An npm chosen that way is not used. If the project's own `node_modules` already holds a matching Node, npx picks that copy, and it is used only when the commit declares it.

### Interrupted checks in supervised loops

- If you interrupt a check on a change, the run ends `blocked` and keeps the change as it was. It starts no other check, no repair and no review. An interrupted plan check used to count as a result, and could even be recorded as `confirmed`.
- A check on the unchanged project that ran out of the run's time is no longer saved as a failure of your profile.
- When a check does not finish, `loop doctor --check` says so. It used to call it a problem in your profile.

### Failed replay cases

- When a replay case failed and the project's own check passed, a run could stop and blame that check, because it failed on the unchanged project. The builder now gets the failed case to repair. The same holds when a repair breaks a project check that passed earlier in the run.

### Advice from `loop doctor`

- It no longer suggests a recheck when the builder did not confirm the change or nothing changed. When a check failed, it also gives the command for a linked retry.
- It says when a recheck would finish the run without an acceptance review.
- While another process works on the run, it says to wait and suggests nothing else.

### Parallel loops

- A turn that changes more than a megabyte of file paths no longer ends `blocked` with `E2BIG`.
- A loop started from a Git hook also stops when a relative `GIT_DIR` with an absolute `GIT_WORK_TREE` redirects Git, and ignores the hook's pathspec settings.

### Upgrade

Install both files in one command:

```sh
npm install --save-exact https://github.com/agrestic-ai/mnmx/releases/download/v0.2.1/mnmx-engine-0.2.1.tgz https://github.com/agrestic-ai/mnmx/releases/download/v0.2.1/mnmx-harness-0.6.1.tgz
```

If you use only the engine, install only the first file. Saved decisions, keys, queues and runs from v0.2.0 keep working.

## v0.2.0

Engine 0.2.0 and harness 0.6.0.

### Saved decisions

- `mnmx pilot runs AUDIT.git PUBLIC.json GOAL COMMIT` checks the signed history in a mirror and lists the saved runs for one commit.
- In the starter, `mnmx read demo` also shows the commit you checked out and its saved runs in `checkout`.
- `mnmx submit demo` says whether it recorded a decision (`"replayed": false`) or returned an earlier one (`"replayed": true`).
- `mnmx init` and `mnmx project show` count tracked files with uncommitted edits in `pilot.pending.tracked`.
- `mnmx check demo` and `submit demo` test the commit with the tools it installs itself. Tools from your project's `node_modules` or a parent folder no longer let a test pass. If the temporary directory lies inside an npm project, the check stops and names the setting to change.
- `mnmx init` suggests `mnmx check demo` when only the engine is installed, and `mnmx loop` when the harness is there too.
- Saved history stays separate from your project when MNMX runs in a Git hook, a linked worktree or a clone. A check from a hook in a linked worktree no longer moves you off your branch.
- If key files or `audit.git` are missing or invalid, nothing is written. The message names the problem.
- v0.1.0 could record from a shallow clone without saving the commit's history. Recording a later commit from a complete copy restores the missing parents. To replay the old decision itself, record the same commit and run again from a complete copy.

### Parallel loops

- `mnmx loop --status` includes advice on work that failed before. With several items available, a loop prefers others while a repeated failure cools down.
- A loop started from a Git hook no longer touches your staging area or the commit you are making.

### Supervised loops

- After the checks pass, a reviewer reads the change against the goal and the plan. Problems go back to the builder as a repair.
- A supervised run started on v0.1.0 finishes without the review. The other changes below apply to it.
- A plan can name a check. It runs on the unchanged project and on the change, so the receipt shows whether the check tells them apart.
- `loop apply` copies a finished change into the project if its files have not changed since. `loop land` records whether a commit matches it.
- `loop next-goal` shows which goal comes next. Each run carries forward what earlier runs left open.
- A profile can name evidence commands, whose dated output reviewers can cite.
- A driver that cannot launch, or whose answer is rejected, gets another attempt.
- `limits.clock` can be `first-answer`, which starts the time limit when the first answer is accepted.
- A quote whose spaces or line breaks differ in length from its source is accepted when its match is unique.
- The harness exports `reviewRetries`, the function behind the advice on failed work.
- `loop template` prints a blank answer for the open stage. `loop doctor` can test the driver (`--driver`) and run your checks (`--check`). `loop prune` deletes the large copies of old runs.

### Changed behavior

- In a shallow clone, `pilot record`, `submit` and new `mnmx loop` work stop before saving anything or asking an agent. Run `git fetch --unshallow`, or set `fetch-depth: 0` on the GitHub Actions checkout step.
- The review after the checks uses at least one more model session per supervised run. If your profile sets `limits.sessions`, raise it by 1 + `maxRepairs`, or a run can end `blocked` before the review.
- A handler used with `loop continue --driver`, or a script that answers stages, must answer the new `acceptance` stage with `requestHash`, `accepted`, `findings` and `unverified`. If yours does not, set `"acceptanceReview": false` in the profile. That leaves the review out.
- If the profile's check also fails on the unchanged project, a supervised run ends `blocked` and names the command. It no longer spends repairs on it.
- A supervised run without any check ends `implemented-unverified`. It used to end `implemented`.
- Without a named goal, a supervised run takes the goal that has waited longest for a review.
- Every result of `engine.submit` has the field `replayed`.

### Upgrade from v0.1.0

Install both files in one command, because harness 0.6.0 needs engine 0.2:

```sh
npm install --save-exact https://github.com/agrestic-ai/mnmx/releases/download/v0.2.0/mnmx-engine-0.2.0.tgz https://github.com/agrestic-ai/mnmx/releases/download/v0.2.0/mnmx-harness-0.6.0.tgz
```

If you use only the engine, install only the first file. Saved decisions, keys and queues from v0.1.0 keep working.

## v0.1.0

First public packages: engine 0.1.0 and harness 0.5.1.
