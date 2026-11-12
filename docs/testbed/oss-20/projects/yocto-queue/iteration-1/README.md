# yocto-queue / cycle 1

Builder: fresh `gpt-6.1-terra`. Independent evaluator: fresh `gpt-6.1-sol`.
Isolation: instructions on shared filesystem, with batches of independent projects
sharing a builder context. Original code and evaluator evidence were withheld.

- `bundle/` and `input-manifest.json`: exact immutable builder requirements.
- `acceptance-cases.json` and `suite-identity.json`: frozen stable semantic cases.
- `reconstruction.tar.gz`, `artifact.json`, `frozen/`: archived reconstruction and SHA-256 identity.
- `builder-report.md`: builder assumptions, validation and limitations.
- `evaluation/`: prereview plan, executed stable and extra probes, baseline rechecks,
  same-ID comparisons, classification, quality observations and command logs.
- `measurement.json`: independently supplied evidence passed through actual Agrestic holds.

The original archive, license evidence, pinned revision and initial baseline are
in `../evaluator/`. Builder locations and some historical logs cite temporary
paths; frozen archives and saved probe sources are the durable evidence.

## Reproduce

From this iteration directory, inspect the frozen artifact without temporary
builder paths:

```sh
candidate=$(mktemp -d)
tar -xzf reconstruction.tar.gz -C "$candidate"
node ../evaluator/probes.mjs "$candidate"
```

Stable probes emit result JSON even when requirements fail. Inspect each status;
process success alone does not establish acceptance. The evaluator's command log
and reproduction script, when present, also exercise the independent extras and
original baseline. Rerunning scripts can refresh result files, making old
measurements stale until the gate is rerun.

From the repository root:

```sh
node scripts/testbed/replay.mjs gate docs/testbed/oss-20/projects/yocto-queue 1
npm run testbed:report
```

See `evaluation/reconstruction-judgment.md` for expected results and decisions.
Archives are retained locally alongside source and hashes; keep them when moving
this experiment to another machine. Scope is the stated public functionality,
not every upstream feature or source-level equivalence.
