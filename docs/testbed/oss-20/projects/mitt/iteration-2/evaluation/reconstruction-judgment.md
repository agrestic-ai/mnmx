# Independent iteration 2 reconstruction judgment: mitt

## Functional evidence

Candidate passes 10/10 unchanged stable cases and 3/3 independent extra cases. Frozen original snapshot through its adapter also passes all these cases. Stable and extra result files are plain arrays with goalId and entryId mappings. The prior three extra assertions and IDs were repeated unchanged; no extra IDs were added.

All 13 existing IDs remain pass → pass compared with iteration 1; no regression, improvement, or unresolved nonpass is evidenced. See same-id-movement.json for each identity.  There are no failed, partial, unsupported, or untested results in the executed suites, so no nonpass classification or failing reproduction is applicable. No baseline defect or evaluator assumption causing failure was observed.

The complete scoped contract was considered in addition to the ten examples. Package metadata declares ESM, index.js provides the stated exports, and inspected source has no dependencies or Agrestic imports. Functional evidence supports successful reconstruction of this declared scope; finite probes do not establish behavior for every possible input. Excluded requirements and implementation similarity were not scored. No new material ambiguity requires project-level refinement.

## Qualitative source inspection (separate from functional scores)

Closure-bound methods support detachment; typed dispatch copies its handler list. off(type) deletes the Map entry. This is explicitly allowed by mitt-map-empty-list-policy; the original retaining an empty array is also allowed. Wildcard mutation timing remains excluded.

## Reproduction and integrity

Run `sh reproduce.sh` from this evaluation directory (or by absolute path). It extracts the immutable evaluator/original-snapshot.tar.gz and executes archived fixed-probes.mjs and independent-probes.mjs against the frozen build and baseline. original-adapter.mjs archives the exact adapter used. commands.log retains commands, runtime version and diagnostics. Frozen builds, input bundles, acceptance cases, artifacts, original archive, stable evaluator suites and original engine were not edited. plan.md was written from input requirements before source/report inspection.
