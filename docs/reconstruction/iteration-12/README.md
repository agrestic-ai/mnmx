# Iteration 12 — unchanged-goals replay

Fresh goals-only builder and separate fresh evaluator; instruction-only filesystem isolation. Candidate frozen before evaluation, with no coaching or repairs. The original implementation is unchanged. Inputs are byte-identical to iteration11, as documented in goal-refinements.md/diff.

| Evidence | Original | Reconstruction |
| --- | --- | --- |
| Trusted mechanical holds | 16 pass | 6 pass, 10 fail |
| Self-tests | 126 pass | 67 pass |
| Fixed C01–C23/R01–R04 | 27 pass | 27 pass |
| Fixed extras | 12 pass, X10/X11 fail | 14 pass |

Candidate's ten mechanical failures are missing own-test demonstrations for 36 acceptance entries; independent passing bounded probes do not satisfy the shipped-test obligation. History scanning is a separately disclosed code.cost limitation. Evaluator rubric scores: narrative4, essential4, focus4, fidelity4, cost1, tests.faithful3; no pinned judge ran. All independent cases passed in fresh archive reproduction, but these are bounded scenarios, not proof of complete conformance. The goals are clear on missing demonstrations and incremental cost, so no specification expansion is justified. Continue with fresh cycle13 after outcome-only clarification of omitted version/unit selection; convergence is not established.

Artifacts: frozen goals/input manifest; original snapshot/state; reconstruction archive/source manifest/hash; builder report/questions; trusted baseline/measurement/logs/context/integrity; pre-inspection plan; independent adapters/results/repeated logs; coverage-by-goal, judgment and separate quality rubrics; and reproduce.sh with executed reproduction.log/summary. Shared semantic suite is ../replay-11-13/shared-suite. Archive snapshots omit caches, dependencies, secrets and prior replay archives. Temporary paths in logs refer to historical extractions; source citations refer to archived content.

From this directory, with Node26/npm/Git and cached dependencies:

```sh
npm_config_offline=true sh reproduce.sh
```

Without a populated cache, omit npm_config_offline. Script extracts fresh archives, installs, runs trusted measurement and both suites on both implementations. Probe processes exit zero for requirement failures; inspect JSON statuses. Expected results are the table above. Source hashes remained unchanged after measurement and reproduction. Archives are retained locally and ignored under repository convention; preserve them alongside reports to replay elsewhere. External pilots and pinned quality judge were not run.
