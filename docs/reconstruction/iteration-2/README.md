# Iteration 2 artifacts

Run November 1, 2026. Summary: [reconstruction report](../report.md#iteration-2).

- `reconstruction.tar.gz`: frozen goals-only reconstruction, including goals,
  source, tests, package lock, README and builder report. Excludes dependencies,
  generated dist and npm cache.
- `original-snapshot.tar.gz`: original source, goals, documentation, package
  metadata and measurement scripts as captured before evaluation. Includes
  pre-existing local changes; this is not necessarily a committed revision.
- `measurement.json` / `baseline.json`: trusted mechanical-hold results.
- `reconstruction-judgment.md` / `baseline-judgment.md`: independent evaluations.
- `checklist.md`: 34-item historical closeness checklist with evidence.
- `independent-probes.mjs` / `probe-results.json`: independent reconstruction
  behavior checks and recorded outcomes.
- `original-probes.mjs` / `original-probe-results.json`: four demonstrated
  baseline defects, asserted as reproductions rather than passing requirements.
- `builder-report.md`: builder decisions, ambiguities and validation.

Paths in recorded evidence refer to the temporary directories used during the
run. Source line references resolve against the corresponding archived snapshot.
The builder and evaluator were separate fresh-context agents. Their isolation
was instruction-based, not an OS access-control sandbox. The evaluator's scores
are not executions of the goals' pinned model.

## Reproduce

Use Node 26 (the recorded run used v26.13.0), npm, and Git with merge-tree support.
From this artifact directory, extract into a fresh temporary directory:

```sh
experiment_dir=$(mktemp -d)
mkdir "$experiment_dir/reconstruction" "$experiment_dir/original"
tar -xzf reconstruction.tar.gz -C "$experiment_dir/reconstruction"
tar -xzf original-snapshot.tar.gz -C "$experiment_dir/original"
cp independent-probes.mjs original-probes.mjs "$experiment_dir/"
cd "$experiment_dir/reconstruction"
npm ci
npm run typecheck
npm test
node "$experiment_dir/independent-probes.mjs" "$experiment_dir/reconstruction"
cd "$experiment_dir/original"
npm ci
npm run build
node scripts/reconstruction/measure.ts "$experiment_dir/reconstruction" --out "$experiment_dir/measurement.json"
node "$experiment_dir/original-probes.mjs" "$experiment_dir/original"
```

Probe scripts write results and temporary Git repositories beside themselves.
The reconstruction probe runner records FAIL outcomes in JSON; it does not use
its exit status to indicate requirement failures. Expect 21 PASS, 4 FAIL,
1 INSPECTION_GAP and 1 SPEC_AMBIGUITY for this frozen artifact. These focused
probes are not exhaustive coverage of every goal or concurrency scenario.
