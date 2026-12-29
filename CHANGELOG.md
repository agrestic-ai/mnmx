# Changelog

## Unreleased

Changes after engine 0.2.0 and harness 0.6.0. The versions stay the same until the next release.

- When the builder did not confirm the change, or nothing changed, `loop doctor` gives the linked retry. When the project's own check failed, a recheck helps only if the cause was outside the candidate. If the check also fails on the unchanged project, correct the profile and link a retry.
- An interrupted check counts as no result, whether it is the project check on the unchanged project, the project check on the candidate, or the plan's check. The run ends blocked and says so. It starts no repair, replaces no candidate and starts no acceptance review. `loop doctor` offers the recheck with the linked retry beside it, and the recheck finishes the run.
- A loop turn that changes more than a megabyte of file paths no longer ends blocked with `E2BIG`. The loop passes paths to Git on standard input.
- Only the harness's own error at the start of a check's output means timeout or interruption. An interrupted plan check on the unchanged project is run again.
- A check on the unchanged project that was interrupted, or that the run's time limit stopped, is no result and is not saved, so `loop doctor` no longer sends the person to correct the profile. This includes a run saved by v0.2.0 whose check the run's own time limit stopped. A recheck with other `--env` or `--scratch-env` settings clears the saved result for the unchanged project. When `candidate.patch` is missing, doctor compares the file lists. While another process owns the run, doctor says to wait and lists no alternatives.
- The starter's commit test no longer takes tools from any `node_modules/.bin` on `PATH` or packages from `NODE_PATH`. It stops when any parent of the temporary folder has a `node_modules` folder. It keeps the Node that runs mnmx when `npx -p node@24` put one in a folder it drops, but never a Node from the project's own folders. When npm cannot start, or `npm ci` or `npm test` fails after folders were dropped, it prints why and names them. The verdict does not change.
- The loop's guard also stops when a relative `GIT_DIR` with an absolute `GIT_WORK_TREE` redirects Git, and cleans up its branch and worktree. It ignores `GIT_GLOB_PATHSPECS`, `GIT_NOGLOB_PATHSPECS` and `GIT_ICASE_PATHSPECS` from a hook.
- The README says a Git hook runs at the top of the checkout, so MNMX must be installed there.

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
