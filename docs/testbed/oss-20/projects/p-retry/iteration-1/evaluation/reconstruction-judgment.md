# Reconstruction judgment: p-retry

**PASS on stated scope.** Stable candidate: 12/12 pass. Independently extracted original: all stable cases pass. Candidate extra results are retained in extra-probe-results.json; original comparisons in extra-baseline-recheck.json.

## Functional findings

All stable and candidate extra cases pass. Extra E03 originally assumed null retries is invalid; original accepts null (defaults to 10), rejects true, NaN and -Infinity before calling input. The statement “Invalid retries” does not define null handling, so this is an evaluator assumption/goal ambiguity, not a baseline defect or reconstruction failure. Exploratory null expectation is excluded from gated extra-cases and retained in ambiguity-results.json; next-cycle README clarifies the original null default behavior without changing stable IDs. Gated E03 checks true, NaN and -Infinity only. Frozen candidate rejects null, a compatibility difference only after the refinement. E04 separately checks Infinity, ensuring at least three unambiguous extra probes.

## Independent method and reproducibility

Plan written before frozen source inspection. Evaluated root ESM import and public observables, then inspected source only to explain results. stable-probes.mjs preserves the old evaluator. commands.log records actual extraction paths, dependency extraction commands and Node version. reproduce.sh recreates original in a fresh temporary directory and runs stable and independent cases against both targets. No frozen sources, iteration goals, fixed acceptance cases or engine files were changed.

## Quality judgment (separate from functionality)

Small retry loop handles stated hook/policy sequencing and receiver forwarding. Universal TypeError exclusion is permitted by scoped ordinary TypeError goal and explicit network detection exclusion; do not infer a failure from it.

## Classification

No stable baseline defect observed. Unstated source similarity, data structures, complexity and excluded API behavior do not gate the reconstruction. Known ambiguity and refinements, if any, are recorded in ../goal-refinements.md.
