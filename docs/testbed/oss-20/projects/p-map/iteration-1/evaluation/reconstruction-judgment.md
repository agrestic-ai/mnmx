# Reconstruction judgment: p-map

**FAIL: clear aggregate requirement violation.** Stable candidate: 11/11 pass. Independently extracted original: all stable cases pass. Candidate extra results are retained in extra-probe-results.json; original comparisons in extra-baseline-recheck.json.

## Functional findings

E03 is a clear failure of p-map-aggregate/aggregate: stopOnError false must run all items and reject AggregateError containing failures in input order. A mapper that returns Promise.reject(undefined) is still a failure. Candidate resolves because errors.filter(x => x !== undefined) silently discards this rejection. Original rejects AggregateError with errors [undefined]. This is neither an exotic iterator race nor an excluded API. Repeated execution reproduces the result. Do not weaken goals or stable acceptance; preserve E03 as a next-cycle regression.

## Independent method and reproducibility

Plan written before frozen source inspection. Evaluated root ESM import and public observables, then inspected source only to explain results. stable-probes.mjs preserves the old evaluator. commands.log records actual extraction paths, dependency extraction commands and Node version. reproduce.sh recreates original in a fresh temporary directory and runs stable and independent cases against both targets. No frozen sources, iteration goals, fixed acceptance cases or engine files were changed.

## Quality judgment (separate from functionality)

Concise worker pump supports async sources and ordering. Error storage uses undefined as an absent marker, causing the demonstrated semantic loss; use independent presence tracking in a future builder, without repairing this artifact.

## Classification

No stable baseline defect observed. Unstated source similarity, data structures, complexity and excluded API behavior do not gate the reconstruction. Known ambiguity and refinements, if any, are recorded in ../goal-refinements.md.
