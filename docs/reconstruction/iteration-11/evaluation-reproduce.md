# Independent evaluator reproduction

Run from this iteration directory. Requires Node 26 (or a Node runtime supporting direct TypeScript imports) and Git. Evaluator scripts import package public source; they do not import source tests or fixtures. No package dependencies are needed by these probes. The trusted build/test measurement is a separate orchestrator artifact.

```sh
original=$(mktemp -d)
tar -xzf original-snapshot.tar.gz -C "$original"
node ../replay-11-13/shared-suite/run.mjs "$PWD/original-adapter.mjs" "$original" "$PWD/original-probe-results-rerun.json" > original-probes-rerun.log 2>&1
node ../replay-11-13/shared-suite/run-extras.mjs "$PWD/original-extra-adapter.mjs" "$original" "$PWD/original-extra-results-rerun.json" > original-extras-rerun.log 2>&1
```

Stable original expected: 27 pass, including newly exercised C12/C14 public memory race cases. Extras original expected: X10/X11 fail, remaining 12 pass. The failures reproduce existing target-only measure omissions; original results are never the acceptance oracle.

Candidate probe-only reproduction (build first, or use the full `./reproduce.sh`):

```sh
candidate=$(mktemp -d)
tar -xzf reconstruction.tar.gz -C "$candidate"
(cd "$candidate" && npm ci --offline --ignore-scripts && npm run build)
node ../replay-11-13/shared-suite/run.mjs "$PWD/candidate-adapter.mjs" "$candidate" "$PWD/candidate-results-rerun.json" > candidate-probes-rerun.log 2>&1
node ../replay-11-13/shared-suite/run-extras.mjs "$PWD/candidate-extra-adapter.mjs" "$candidate" "$PWD/candidate-extra-results-rerun.json" > candidate-extras-rerun.log 2>&1
```

Candidate expected: 27 stable passes and 14 additional passes. The trusted demonstrated-entry harness verdict remains fail. `race-adapter.mjs` is imported by both stable adapters and must remain alongside them. Every referenced temporary source path in logs corresponds to a fresh archive extraction; source citations in judgments are relative to that archive. Temporary real Git repositories created by adapters are disposable and never touch the user repository.

Shared suite statuses distinguish executed assertion failure from adapter inability. The stable runner exits nonzero for harness crashes, not requirement failure. Extra runner records scenario exceptions as untested with stack evidence; inspect each such result before drawing conclusions. JSON, raw logs and repeated executions are retained.

X20 uses a physical `.lock` file on the destination record ref to cause Git's transaction prepare to fail, captures the delegated real store error, then removes the file and retries a new request. The store wrapper merely logs and rethrows real errors; it does not create failure. X22 own observe uses the public signed store append path in the original because its engine observe call requires a workspace; all governed lands and own judgments use the engine. X21 uses explicit unit/version selectors where documented, and records name-only defaults separately.
