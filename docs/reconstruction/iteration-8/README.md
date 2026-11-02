# Iteration 8 artifacts

Fresh-context builder received only the frozen goals. A separate fresh evaluator
used the fixed shared semantic suite and a public-API adapter. Isolation was
instruction-only on a shared filesystem. The original implementation was not
replaced. Source citations in reports resolve against the archives; recorded
temporary paths identify the evaluation copies used at the time.

- `input-manifest.json`: exact goal bundle file hashes.
- `goal-refinements.md` / `.diff`: classified rationale and input delta.
- `original-snapshot.tar.gz`, `original-state.json`, `baseline.json`: original
  source including relevant local changes, identity and mechanical baseline.
- `reconstruction.tar.gz`, `artifact-identity.json`: frozen source archive/hash.
- `builder-report.md`, `builder-questions.md`: builder choices and questions.
- `measurement.json`, `measurement-context.json`: trusted fresh-extraction checks.
- `candidate-adapter.mjs`, `probe-results.json`, `raw.log`: shared-suite evidence.
- `reconstruction-judgment.md`: feature findings, coverage and separate quality
  rubric judgments; not an execution of the pinned judge model.
- Extra probes/results, when present, are separate from the frozen shared suite.

Shared suite, original adapter and behavioral baseline are in
`../replay-7-9/shared-suite/`. Do not infer exhaustive correctness from case counts;
inspect partial coverage, unsupported, inspection-only and untested entries.

## Reproduce from this directory

Use Node 26 and Git with merge-tree/update-ref transaction support. Copying the
adapters into this temporary layout preserves their shared-suite relative imports:

```sh
artifact_dir=$(pwd)
suite_dir=$(cd ../replay-7-9/shared-suite && pwd)
replay_work=$(mktemp -d)
mkdir "$replay_work/candidate" "$replay_work/original" "$replay_work/evaluation"
cp -R "$suite_dir" "$replay_work/shared-suite"
cp "$artifact_dir/candidate-adapter.mjs" "$replay_work/evaluation/"
tar -xzf reconstruction.tar.gz -C "$replay_work/candidate"
tar -xzf original-snapshot.tar.gz -C "$replay_work/original"
(cd "$replay_work/candidate" && npm ci --ignore-scripts && npm run typecheck && npm test && npm run build)
node "$replay_work/shared-suite/run.mjs" "$replay_work/evaluation/candidate-adapter.mjs" "$replay_work/candidate" "$replay_work/candidate-results.json"
(cd "$replay_work/original" && npm ci --ignore-scripts && npm run build)
node "$replay_work/shared-suite/run.mjs" "$replay_work/shared-suite/original-adapter.mjs" "$replay_work/original" "$replay_work/original-results.json"
(cd "$replay_work/original" && node scripts/reconstruction/measure.ts "$replay_work/candidate" --out "$replay_work/measurement.json")
```

The suite exits nonzero for harness failure, not failed requirements. Read every
JSON case status. The report records expected results. For an extra probe, copy
it beside the candidate adapter in `evaluation/` and run its documented command
against `$replay_work/candidate`; do not silently add it to shared-suite counts.
