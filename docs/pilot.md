# Pilot one CI decision

Start with a local rehearsal. The first live question is whether someone can recover a merge decision from Git without the original checkout, conversation, or signing keys.

## Rehearse with a project you trust

Use Git with SHA-1 repositories, Node 22.18 or later, and npm. Install the packed CLI as shown in the [README](../README.md#run-the-pilot-locally). That is the v0.3.1 release. If you are still on v0.1.0, see [Still on v0.1.0](#still-on-v010).

Use a separate clone outside other npm workspaces, and run the commands below one at a time from its root. Keep your temporary directory outside npm projects too. npm can pick up tools from a parent folder when it runs the tests, so the check stops if it finds any there.

```sh
./node_modules/.bin/mnmx init
./node_modules/.bin/mnmx check demo
./node_modules/.bin/mnmx submit demo
./node_modules/.bin/mnmx read demo
```

The local starter uses the root package's committed `npm test` script. Each check and submission gets a fresh detached checkout. A lockfile triggers `npm ci`. Missing tests, dependencies without a lockfile, an unsuccessful install, or an interrupted test produce `unknown`. A completed test command with a nonzero exit produces `fail`. For `fail` or `unknown`, `check` exits 1 without saving a decision and `submit` returns a rejection with exit 1. You can still run `read demo`. An execution or storage error exits 2. For this rehearsal use trusted project scripts, since they run as your local user.

In a throwaway project, commit a passing test, submit, and save its SHA. Commit a change that breaks the test, fix it only in your working tree, then submit again. Expect a rejection for the second commit. Switch back to the first commit and run `read demo`. The latest saved decision still describes the second commit. Compare the full commit in its request ID with `git rev-parse HEAD`. Certification describes your checkout. The starter stores decisions and keys under `$(git rev-parse --path-format=absolute --git-common-dir)/mnmx-pilot`. Submitting leaves your project branch in place.

If the tests pass, fail and pass again on one commit, the third submit returns the first decision. The rejection is still the newest saved decision, which you can see in `latest` with `read demo`. The CLI marks the returned decision `"replayed": true`. Run `check demo` for a fresh preview of committed HEAD without saving a decision.

In the generated starter, `read demo` keeps the newest decision for the whole goal in `latest`. Switching commits does not change that history. The CLI also shows the full Git commit in `checkout.commit` and all its saved runs in `checkout.runs`, oldest first.

### Verify your latest decision locally

Run `./node_modules/.bin/mnmx read demo` in the trial project. If `latest` is null, you have no saved decision to verify. Otherwise, split `latest.requestId` at the slash. Set `SHA` to the full commit before it and `RUN` to the name after it (`local-pass`, `local-fail` or `local-unknown`).

```sh
PILOT="$(git rev-parse --path-format=absolute --git-common-dir)/mnmx-pilot"
./node_modules/.bin/mnmx pilot replay "$PILOT/audit.git" "$PILOT/public.json" demo "$SHA" "$RUN"
```

Read `verdict` and `decision`. A verified rejection also exits 0. Replay checks the saved evidence without running the project’s tests again.

## Recover a decision on a separate checkout

A read-only mirror includes project files and history, even from commits you only previewed with `check demo` on another branch. Share it only with someone authorized to read all of that material. Keep `private.json` on the writer. Back up the bare repository with **all refs**, the public keys and the exact CLI package used for the pilot. Back up the private keys separately for writer recovery.

As the reader, start in an empty private folder outside other npm workspaces. Set `PACKAGE` to the path or trusted release URL of the exact engine package the writer used, `AUDIT_URL` to the approved read-only URL or path to `audit.git`, and `PUBLIC_KEYS` to the path of an independently trusted copy of `public.json`.

```sh
npm install --prefix . --no-save --package-lock=false "$PACKAGE"
git clone --mirror "$AUDIT_URL" reader.git
```

Use the writer’s `SHA` and `RUN` or [find the saved runs](#find-the-saved-runs) in the mirror. A mirror is a snapshot. To verify a newer decision, confirm its request ID with the writer and repeat the reader setup in a fresh folder.

```sh
./node_modules/.bin/mnmx pilot replay reader.git "$PUBLIC_KEYS" demo "$SHA" "$RUN"
```

Replay verifies the goal's signed record chain, the retained candidate, the evidence address, runner signature and policy lock. It reruns the measure and compares the result with the signed decision. A verified rejection exits 0 and prints its original verdict. A verification error exits 2. `git clone --mirror` matters because the audit history and evidence live under custom refs.

Recording needs a checkout with its full history. In a shallow clone, `pilot record` and `mnmx loop` both stop before saving anything or starting any agent work: run `git fetch --unshallow`, or set `fetch-depth: 0` on the GitHub Actions checkout step. A loop goes on when the history it needs is already saved, and a queue with nothing to do reports that as usual.

### Find the saved runs

List the runs for one commit after the CLI verifies the signed goal history:

```sh
./node_modules/.bin/mnmx pilot runs reader.git "$PUBLIC_KEYS" demo "$SHA"
```

Use the full commit ID. An empty list means the verified mirror has no matching decision. An empty history or invalid trust produces an error. Replay every matching run with the trusted public keys. A replay verifies the evidence for that run separately.

### Still on v0.1.0

v0.1.0 has no `"replayed"` field, no `checkout` field in `read demo`, and no `pilot runs` command. After `init` it suggests `mnmx loop`, which needs the harness: run `check demo` instead. Its `npx` can let a test use an old tool after the commit removes that dependency, so call `./node_modules/.bin/mnmx`. Upgrade with the install command in the [README](../README.md#install-the-engine-and-improvement-harness-together). If you must read a mirror with v0.1.0, get the commit with `git rev-parse HEAD` and list every saved decision in the mirror with Git. To list them in the trial project instead, set `PILOT` as [above](#verify-your-latest-decision-locally) and replace both occurrences of `reader.git` with `"$PILOT/audit.git"`.

```sh
git --git-dir=reader.git rev-list refs/records/demo | while read -r record; do
  git --git-dir=reader.git show "${record}:record.json" | grep -o '"requestId": *"[^"]*"'
done
```

Each line shows the full commit ID and the run ID, joined by a slash. For CI receipts, use `refs/records/pilot.ci`. This listing does not check signatures, so replay every run you find for your commit.

## Observe an existing GitHub Actions workflow

Use a trusted recorder with Git, Bash, the GitHub CLI and the packed `mnmx` executable on PATH. Choose one existing **push** workflow that tests the exact default-branch commit. Its overall conclusion is the pilot input. Confirm that a skipped test job cannot make the selected workflow report success. The collector reads GitHub and writes a local audit repository. The recorder can be a separate machine from the runners that execute project code.

1. Give the recorder read access to the source repo and Actions workflow runs. Keep one state directory per project and workflow. Initialize a new directory under an existing private parent with `mnmx pilot init "$STATE"`.
2. Keep a current read-only clone of the source on the recorder. Fetch the pilot branch and note the commit immediately before the observation window and the final commit in the window.
3. Run the collector below from the mnmx checkout or installed package directory. Supply a first-parent range on the named branch. The starting commit is exclusive. Revisit open windows after CI finishes. An API error stops collection and a retry can repeat the window.

```sh
bash examples/pilot/observe-github.sh "$STATE" "$SOURCE_CLONE" \
  owner/project ci.yml main "$START_COMMIT" "$END_COMMIT"
```

The collector looks up the latest matching push run by workflow, branch and exact SHA. Completed success and failure map to `pass` and `fail`. Missing runs, pending runs and other conclusions map to `unknown`. A pending observation has its own run ID, so its eventual completion can add a decision. Repeated delivery of the same SHA, run ID and verdict returns the original decision. A conflicting result for the same run ID is an error. Use a stable run ID per execution attempt. [GitHub workflow runs API](https://docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-workflow)

Each receipt prints the candidate, run ID, verdict and audit decision. Replay using the CI goal and the printed identifiers:

```sh
mnmx pilot replay reader.git "$PUBLIC_KEYS" pilot.ci "$SHA" "$RUN_ID"
```

For CI systems with their own trusted result feed, the collector's write operation is `mnmx pilot record STATE LOCAL_REPO COMMIT RUN pass|fail|unknown`. It trusts the caller to report the result for that exact commit. Restrict access to the recorder and its keys accordingly. Locally generated signatures identify the recorder as the source of the observation. Use the GitHub run ID and attempt to inspect the provider's evidence.

## Decide whether to gate

Start with one week of observation. Record the source repository, workflow, start and end SHAs and dates, the person reviewing disagreements, and the expected added wait per change. Reconcile every default-branch first-parent commit in that window against the ledger. Report unobserved commits, unknown results and provider errors separately. For sampled passes, failures and unknowns, ask a second engineer to replay the decision with only the mirror, pinned CLI and public keys.

Before enabling enforcement, require a record for every merge, identical replay for every sampled decision and a team decision on disputed outcomes. A post-merge observation cannot enforce a pre-merge rule. Enabling a required check in the team's merge queue is a separate integration and decision. Pause the collector by stopping its invocations and retain the audit repo for readers.

If the team later enables gating, review four weeks of raw counts. Measure false blocks as PRs incorrectly blocked divided by all pilot PRs, aiming for under 2%, and report unrecorded merges, later-discovered defects, added wait and operator minutes. Have a person adjudicate suspected false blocks. Record at least one occasion when someone used the history, what they recovered and how long it took. Decide whether to keep the integration after reviewing those costs and outcomes together.
