# Iteration 10 — current-goals reconstruction

One full goals-only replay completed. A fresh builder recreated the package from the current goal bundle; a separate fresh evaluator tested a frozen archive. Instruction-only isolation on a shared filesystem was used. The original implementation and goals were not changed. No evaluator feedback was supplied to the builder.

## Result

| Evidence | Original | Reconstruction |
| --- | --- | --- |
| Trusted mechanical holds | 16 pass | 16 pass |
| Shipped tests | 126 pass | 105 pass |
| Stable independent suite | 25 pass; C12/C14 untested | 27 bounded passes |
| Additional probes | X10/X11 fail; seven pass | X18/X19 fail; X01 ambiguous; seven pass |

The reconstruction is substantial, but not fully conformant. A forecast returns identical date endpoints (X18), and a statement-only serving goal suppresses drift (X19). Judgment-selected analysis also proposes a mechanical ratchet (X01), but the historical prohibition is absent from current goals, so this is ambiguous rather than a demonstrated current-goal violation. The original separately fails target-only quantity recording and stalled rollup (X10/X11), which this reconstruction handles. Additional probe totals differ because X18 was candidate-only; do not treat raw counts as comparative completeness. See the independent judgment for case-specific partial coverage and separate quality scores.

The goals already prohibit X18/X19 and remain unchanged. `goal-refinements.diff` and `next-series.ts` stage a proposed clarification for future input that explicitly excludes judgment-driven mechanical ratchets. No convergence claim follows from a single cycle with material failures. External multi-week pilot objectives were not executed.

## Artifacts

- `input-manifest.json`, `goals-bundle.tar.gz`, `input-changes.md`: frozen inputs and differences from iteration 9.
- `original-snapshot.tar.gz`, `original-state.json`: original source and revision.
- `reconstruction.tar.gz`, `artifact-identity.json`, `reconstruction-manifest.json`: frozen candidate source and hashes.
- `builder-report.md`, `builder-questions.md`: builder assumptions, limitations and generic tooling help.
- `baseline.json`, `measurement.json`, associated contexts/logs: trusted mechanical checks.
- `measurement-integrity.json`: no archived source changed during measurement.
- `plan.md`, `suite-manifest.json`: pre-inspection evaluator plan and fixed suite identity.
- `candidate-adapter.mjs`, `candidate-compat.mjs`, `candidate-races.mjs`, `probe-results.json`, `raw.log`: stable-suite adapter and observations.
- `candidate-extra.mjs`, `extra-probe-results.json`, `extra-raw.log`: separately labeled extra probes.
- `original-adapter.mjs`, `original-extra.mjs`, original results/logs and `original-judgment.md`: independent baseline.
- `reconstruction-judgment.md`, `quality-rubrics.md`: conclusions and separately qualified rubric judgments.
- `goal-refinements.md`, `goal-refinements.diff`: gap classification and proposed next-cycle clarification.
- `reproduce.sh`, `reproduction.log`, `reproduction-summary.json`: independently rerun reproduction evidence.

## Reproduce

Use Node 26, npm, and Git with merge-tree/update-ref transaction support. From this directory:

```sh
sh reproduce.sh
```

For a machine whose npm cache already contains the locked dependencies:

```sh
npm_config_offline=true sh reproduce.sh
```

The script extracts both archives into fresh temporary directories, installs/builds, runs the original trusted measurement harness on the candidate, then runs stable and additional probes on both. It prints the result directory. Probe processes exit zero for requirement failures; inspect their JSON statuses. Expected results are in the table above and `reproduction-summary.json`. Temporary paths in raw logs are historical; source citations refer to archived files.

The shared semantic suite is reused unchanged from `../replay-7-9/shared-suite`; adapters translate public APIs, not expected behavior. Archives are retained locally and ignored by Git under the existing repository convention. Preserve them with this directory to reproduce on another machine.
