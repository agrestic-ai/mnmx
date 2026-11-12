# Reconstruction judgment: p-timeout

**PASS on stated scope.** Stable candidate: 12/12 pass. Independently extracted original: all stable cases pass. Candidate extra results are retained in extra-probe-results.json; original comparisons in extra-baseline-recheck.json.

## Functional findings

No observed scoped requirement failure. Additional cases broaden coverage beyond the stable suite; passing does not prove all possible schedules.

## Independent method and reproducibility

Plan written before frozen source inspection. Evaluated root ESM import and public observables, then inspected source only to explain results. stable-probes.mjs preserves the old evaluator. commands.log records actual extraction paths, dependency extraction commands and Node version. reproduce.sh recreates original in a fresh temporary directory and runs stable and independent cases against both targets. No frozen sources, iteration goals, fixed acceptance cases or engine files were changed.

## Quality judgment (separate from functionality)

Shared settlement/cleanup centralizes timer and listener cleanup. Repeated clear and fallback promise assimilation pass. Cancel throwing and unusual timer adapters are not defined sufficiently to impose additional acceptance.

## Classification

No stable baseline defect observed. Unstated source similarity, data structures, complexity and excluded API behavior do not gate the reconstruction. Known ambiguity and refinements, if any, are recorded in ../goal-refinements.md.
