# Persistent-probe rerun protocol

This is a new, immutable experiment series. `../standalone-5/` remains the historical baseline; `prior-series-hashes.json` captures every pre-existing file before this work. No historical goals, checks, attempts or reports are rewritten.

The treatment combines corrected goals, calibrated and expanded compatibility checks, persistent executable reviewer probes, and independent scope adjudication. It does not isolate a causal effect of the engine change alone. The same five original releases, Terra builder model, Sol reviewer model, and maximum of one initial build plus two repairs are retained. Initial builds see only their corrected goal bundle; repairs are explicitly coached by validated feedback. Held-out checks stay unavailable to live agents.

## Admission and retention

The automatic reviewer adapter launches a fresh Sol reviewer, which proposes a finding, an exact requirement quote, and a standalone Node probe. A second fresh Sol adjudicator receives the fixed requirements, proposed findings and probe source as evidence. It classifies whether the exact expectation is explicit, ambiguous, or out of scope. It cannot introduce new requirements. Both model sessions and their raw responses are preserved.

Only an explicitly grounded probe that repeatedly passes against the pinned original and fails against the candidate is admitted. The harness executes the probe itself, records both targets' observations, hashes and retains the program, and checks artifact immutability. Failed validation and ambiguous/out-of-scope findings are quarantined with reasons. Quarantined claims and reviewer narrative do not enter repair feedback. An explicit but unavailable or broken probe remains an incomplete validation rather than a fabricated success.

Admitted probes run against every later candidate, independent of the next reviewer's verdict. Their failures block acceptance. At the end, the complete admitted corpus is also replayed against every preserved candidate so changes are measured on identical probe IDs. Those retrospective results are distinguished from what was available to a builder at each repair.

This is not hostile-code isolation. Probe programs and agents are trusted local tools with instruction-based read separation. Machine execution validates reproducibility; the separate Sol classification is a fallible semantic judgment, not a proof that a goal entails every assertion.

## Goal corrections and original defects

Corrections resolve behavior the first cohort left implicit, without copying implementation. Each project retains stable goal IDs and records a rationale/diff. Modified semantic checks receive revised IDs or an explicit revision record; new scenarios receive new IDs. Checks are run against the originals before builds, with failures classified rather than suppressed.

Kanboard's written contiguous-order requirement is clarified as one order per column across stored tasks, with close/open changing status without reordering. This preserves a consistent intended invariant instead of encoding the original's inconsistent mixed-status behavior. Any original baseline failures on that invariant remain visible. Original-failing reviewer probes cannot become compatibility regressions; intended requirements beyond the original remain enforced by the frozen contract suite.

## Comparison

Report both the old versus new operational acceptance rates and a common-contract comparison of preserved candidates. The operational rates use different review gates, so an apparent improvement caused only by quarantining unsupported findings must not be described as an artifact improvement. Re-score earlier preserved candidates against the corrected common suites and the new admitted probe corpus, without changing historical reports or exposing those outcomes to live builders.

Distinguish initial-build success, successful repairs among initially failing projects, case fixes, introduced regressions, original defects, quarantine counts, and execution failures. Passing all finite checks demonstrates those checks, not full upstream compatibility or convergence. Runtime packages, adapter hashes, goal/check manifests, provider sessions and every execution remain available for audit and resume.

## CLI implementation reference

The adapter uses local authenticated `codex exec` with fresh ephemeral sessions, structured JSON output, a response schema, and sandbox configuration. The command pattern was checked against [official OpenAI documentation on iterative repair loops](https://developers.openai.com/cookbook/examples/codex/build_iterative_repair_loops_with_codex). Requested models remain `gpt-6.1-terra` and `gpt-6.1-sol`; availability is established by actual provider dispatch, not inferred from documentation.
