# Iteration 3 artifacts

Run November 1, 2026. This experiment uses the
[refined goals](goal-refinements.md); [goal-refinements.diff](goal-refinements.diff)
records the exact change from iteration 2's goals.

- `reconstruction.tar.gz`: frozen fresh-agent source, supplied goals, tests,
  package metadata and builder notes; excludes dependencies, dist and npm cache.
- `original-snapshot.tar.gz`: original engine and revised goals as evaluated,
  including pre-existing local changes; not necessarily a committed revision.
- `measurement.json` and `baseline.json`: trusted mechanical-hold results.
- `builder-report.md`: assumptions, checks and known limitations.
- `plan.md`: independent evaluator's plan, prepared before reading the builder.
- `independent-probes.mjs`, `probe-results.json`, `checklist.md` and
  `reconstruction-judgment.md`: independent behavior evidence and separate
  code-quality judgments.

The builder and evaluator used fresh contexts. Builder isolation was instructed,
not enforced by an OS filesystem sandbox. The builder received only the goals
and generic tooling help, with no prior implementation or evaluation feedback.
Quality scores are evaluator judgments, not executions of the pinned judge model.
Recorded paths refer to the temporary directories used for the experiment; source
references resolve against the archived snapshots.

## Reproduce

Use Node 26 (recorded runtime v26.13.0), npm, and Git with merge-tree support.
From this directory:

```sh
experiment_dir=$(mktemp -d)
mkdir "$experiment_dir/reconstruction" "$experiment_dir/original"
tar -xzf reconstruction.tar.gz -C "$experiment_dir/reconstruction"
tar -xzf original-snapshot.tar.gz -C "$experiment_dir/original"
cp independent-probes.mjs "$experiment_dir/"
cd "$experiment_dir/reconstruction"
npm ci
npm run typecheck
npm test
node "$experiment_dir/independent-probes.mjs" "$experiment_dir/reconstruction"
cd "$experiment_dir/original"
npm ci
npm run build
node scripts/reconstruction/measure.ts "$experiment_dir/reconstruction" --out "$experiment_dir/measurement.json"
```

Read the probe JSON for individual results and untested limitations; the
mechanical test count alone is not a feature-completeness claim. The original
engine was not changed to implement the revised goals during this experiment.
