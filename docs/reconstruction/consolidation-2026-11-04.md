# Goal consolidation — 2026-11-04

User request: consolidate Agrestic's goals around observable behavior and meaningful quality, remove overly prescriptive testing rules, show the changes, and keep rebuilds paused.

## What changed

| Area | Previous requirement | Consolidated requirement |
| --- | --- | --- |
| Test faithfulness | Each tagged test detects every clause of its entry | The suite collectively demonstrates the requirements; tests may divide coverage |
| Evidence technique | Executed isolated mutations and a per-test/per-clause fault inventory | Risk-appropriate behavioral evidence; mutation testing and fault injection are optional tools |
| Test attribution | At most one acceptance entry per test | Multiple entries per test and multiple tests per entry; unknown references still fail |
| Cost evidence | Prescribed operation counters and comprehensive per-operation accounting runs | Appropriate scaling with credible measurement or analysis; methods and sample sizes are flexible |
| Performance | No caches or indexes a hypothetical different structure could avoid | Useful caches/indexes allowed with reliable invalidation and rebuilding from signed truth |
| Structure | Named modules for each concept, a strict reading order, prescribed engine boundaries | Domain concepts and responsibilities are understandable; layouts, algorithms and grouping may differ |
| Simplicity | Nothing duplicated; every helper reused everywhere | Avoid complexity and duplication with material maintenance impact; deliberate repetition is allowed |
| Conformance | Rubric perfection and historical verification procedures could dominate | Explicit observable contracts remain binding; assess quality findings by concrete impact |

## Preserved

The signed-history, trust, atomicity, claim, evidence, graph, certification, series and signal contracts remain intact, including the earlier ratchet, forecast, drift and identity clarifications. Required public exports, TypeScript contracts, headless operation, zero runtime dependencies and real-Git coverage remain requirements. Failures and unknown evidence still cannot be silently accepted. Tests must pass; invalid acceptance references remain faults. Current-state operations must still avoid repeated unnecessary processing of historical prefixes.

`goals/README.md` now explains the distinction between binding behavior, implementation choices and evidence. The quality goal statements and their reviewer rubrics use the same interpretation. Scores are review aids, not proof of correctness or automatic perfection gates. Package conformance is separate from live pilot milestones.

## Compatibility and harness alignment

Goal IDs are unchanged. `build.tests#one-entry` is intentionally replaced by `build.tests#traceability`; its one-entry restriction is removed, not hidden behind the old name. The test measure changes from version 3 to 4 because multiple references are no longer faults. `agrestic.lock` is refreshed for that identity change; no numeric hold is loosened.

The local runner now attributes each valid reference in a passing test and supports collective coverage. Failing references still override passing attribution, and unknown references are reported. Four focused regression tests cover shared/multiple references, failure precedence, invalid references and untagged supporting tests. They run in the normal `npm test` command.

Documentation and the current replay protocol are aligned. Historical goals bundles, reconstructions, test results and judgments remain untouched: they describe their original criteria. The diff below starts from the working tree immediately before this consolidation, so it excludes unrelated earlier uncommitted replay changes.

## Validation and pause

- `npm run typecheck`: passed.
- `npm test`: 130 tests passed, including goal graph/lock validation and the four runner tests.
- `git diff --check`: passed.
- No reconstruction builder or evaluator was started. Replay status remains `paused-by-user`.
- Any future replay requires an explicit resume and a newly frozen bundle; the paused iteration 15 must not silently adopt these changed inputs.

[Consolidation-only diff](consolidation-2026-11-04.diff)
