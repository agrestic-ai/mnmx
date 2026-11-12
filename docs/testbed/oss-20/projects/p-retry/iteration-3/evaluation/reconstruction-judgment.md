# Iteration 3 independent confirmation: p-retry

The frozen reconstruction passes all 17 repeated observable cases. The freshly re-extracted original archive passes the same stable and extra cases. No failing case was observed, so no failure reproduction is required. This confirms this fixed requirement/probe surface; it does not establish complete upstream equivalence.

## Same-ID movement from iteration 2

| ID | Iteration 2 | Iteration 3 | Movement |
| --- | --- | --- | --- |
| C01 | pass | pass | unchanged |
| C02 | pass | pass | unchanged |
| C03 | pass | pass | unchanged |
| C04 | pass | pass | unchanged |
| C05 | pass | pass | unchanged |
| C06 | pass | pass | unchanged |
| C07 | pass | pass | unchanged |
| C08 | pass | pass | unchanged |
| C09 | pass | pass | unchanged |
| C10 | pass | pass | unchanged |
| C11 | pass | pass | unchanged |
| C12 | pass | pass | unchanged |
| E01 | pass | pass | unchanged |
| E02 | pass | pass | unchanged |
| E03 | pass | pass | unchanged |
| E04 | pass | pass | unchanged |
| N01 | pass | pass | unchanged |

All same-ID statuses are unchanged. Stable results are in `probe-results.json`; independent results in `extra-probe-results.json`; fresh original comparisons in `baseline-recheck.json` and `extra-baseline-recheck.json`. Cases preserve goalId and entryId mappings. No goals were refined.

## Quality observations (separate from scoring)

The implementation uses nullish defaulting for retries, accepts Infinity, awaits hooks and policy, and preserves error identity for covered cases. It immediately rejects all TypeErrors; network-TypeError discrimination, arbitrary cancellation during an in-flight input and further upstream API surfaces are outside these repeated probes. These are scope observations, not additional scored failures.

## Reproduction and identity

Run `sh docs/testbed/oss-20/projects/p-retry/iteration-3/evaluation/reproduce.sh` from repository root, or invoke the script by absolute path from another working directory. The script derives its paths from its own location, re-extracts the original/dependency archives into a temporary directory, executes the stable evaluator CLI, and uses the copied independent CLI/export as appropriate. `commands.log` records the successful run. Probe source copies are exact; p-retry N01, when applicable, uses the exact iteration-2 exported regression probe.

`identity-recheck.json` confirms iteration-2/3 bundle files, acceptance cases, suite identity and input manifest are byte-identical. Every frozen file SHA-256 matches artifact.json, and the reconstruction archive SHA-256 matches its recorded artifact hash. Frozen artifacts and evaluator engine were not modified.
