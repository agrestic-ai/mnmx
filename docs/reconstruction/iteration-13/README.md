# Iteration13 — default-selection clarification and final bounded replay

Fresh goals-only builder and separate fresh evaluator; instruction-only filesystem isolation. Candidate archive frozen before evaluation; no coaching or repairs. Original implementation unchanged. Inputs add one outcome-only series.measure-only clarification: omitted selectors resolve current complete identity, publicly separate identities, or refuse ambiguity, never silently combine incompatible measures. IDs remain stable; X24 is new effective13. See input manifest and goal-refinements.md/diff.

| Evidence | Original | Reconstruction |
| --- | --- | --- |
| Trusted mechanical holds | 16pass | 16pass |
| Self-tests | 126pass | 105pass |
| Fixed C01–C23/R01–R04 | 27pass | 27pass |
| Fixed extras X01/X10–X16/X18–X23 | 12pass; X10/X11fail | 14pass |
| New X24 default selection | fail: silently mixed units | pass: current complete identity |

Fresh archive reproduction confirms all results and unchanged source. This is a successful bounded behavioral and mechanical replay, not full convergence. Inspection finds historical processing costs remain inconsistent with code.cost, and test-tag auditing finds partial or misleading demonstrations despite complete tags. External pilot objectives and exhaustive backend/race/statistical behavior were not executed. Cycle13 changed inputs and has no subsequent fresh unchanged-input confirmation. Stop at the announced three-cycle cap; reliable complete recreation is not established.

Artifacts: frozen goals/manifest; input rationale/diff and goal checks; original snapshot/state; reconstruction archive/source manifest/hash; builder report/questions; trusted baseline/measurement/logs/context/integrity; pre-inspection plan; independent adapters/results/raw/repeated logs; test-tag-audit.md/json, coverage-by-goal, reconstruction-judgment and separate quality rubrics; reproduce.sh and executed reproduction.log/summary. Shared definitions and X24 are in ../replay-11-13/shared-suite. Prior assertions unchanged. Temporary log paths identify historical extractions; source citations refer to archived content.

Reproduce from this directory with Node26/npm/Git and cached dependencies:

```sh
npm_config_offline=true sh reproduce.sh
```

Omit npm_config_offline if dependencies must download. Script extracts fresh archives, installs, measures with trusted original harness, then runs stable, extra and X24 suites on both. Requirement failures are JSON statuses, not process failures. Expected results are the table above. Preserve local ignored archives beside reports for reproduction elsewhere. Evaluator scores are narrative4/essential4/focus3/fidelity4/cost1/tests.faithful3. No pinned quality judge ran.
