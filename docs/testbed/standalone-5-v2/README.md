# Five-project persistent-probe rerun

See [RESULTS.md](RESULTS.md) for outcomes, [protocol.md](protocol.md) for the design, and [comparison/results.json](comparison/results.json) for like-for-like measurements. Historical runs under `../standalone-5` are unchanged.

This series uses standalone harness 0.2.0 with fixed corrected goals, automatic Terra builders, fresh Sol reviewers and independent Sol scope adjudication. Reviewer-written executable probes must pass twice on the pinned original and fail twice on the candidate. Admitted probes persist across repairs and resume; ambiguous findings stay out of repair feedback. Maximum budget is one initial build plus two repairs per project.

Projects retain the original releases: jq1.7.1, Ninja1.12.1, Memcached1.6.32, Kanboard1.2.48 and Mermaid11.12.0. Original source archives and upstream provenance are referenced from the preserved earlier series; new public adapters and input identities live in `projects/`. jq/Ninja/Memcached launchers additionally verify the external native binary SHA-256 before every invocation. Runtime/toolchain paths remain host-specific; this is not a hermetic container.

## Install and run

From another project with Node >=22.18 and an authenticated Codex CLI:

```sh
npm install --offline --ignore-scripts --no-audit --no-fund /absolute/agrestic/docs/testbed/standalone-5-v2/runtime/agrestic-engine-0.1.0.tgz /absolute/agrestic/docs/testbed/standalone-5-v2/runtime/distribution/agrestic-harness-0.2.0.tgz
npx --no-install agrestic-harness run /absolute/agrestic/docs/testbed/standalone-5-v2/projects/jq/config.json --output /absolute/new-jq-run
npx --no-install agrestic-harness resume /absolute/new-jq-run
npx --no-install agrestic-harness report /absolute/new-jq-run
```

The harness launches agents automatically. Prepare originals and browser/PHP dependencies following each project's README; configure local paths before starting a new run. Existing configs contain absolute paths to this checkout's scope adapter and Codex executable. Do not edit saved config, goals, checks, reference adapters, or installed runtime to resume an existing run. Use the exact executed archive in `runtime/agrestic-harness-0.2.0.tgz` for reproducing this series' environment; the distribution archive differs only in README text, with recorded hashes.

Actual runs used `/tmp/agrestic-standalone5-v2-runtime/consumer/node_modules/.bin/agrestic-harness`. The engine package is the identical clean-commit archive used in the earlier series; unrelated dirty engine CLI changes were not packaged. Source and package identity are recorded in `runtime/provenance.json`.

For another project, `reviewerProbes.original` points to a public-launchable adapter directory with the same interface as the candidate. Reviewer requests expose `probes`, `reference`, and `persistentResults`. Findings carry a classification and optional `.mjs` filename. The probe receives the target directory as argv[2], emits `{status,detail}`, uses scratch state outside the target, and cleans up its processes. The generic engine supports either built-in Codex or custom command adapters; the separate scope adjudicator is supplied by this cohort's `adapters/review-with-scope.mjs`.

## Evidence layout

- `projects/<name>/`: fixed goal bundle, executable visible/held-out suites, revised case identities, original adapter, refinement rationale and baseline evidence.
- `runs/<name>/attempts/<n>/`: build/freeze/visible/regressions/review/validation/corpus/heldout stages with immutable execution records.
- `comparison/legacy/`: earlier artifacts rescored on corrected suites, without changing their historical results.
- `comparison/legacy-probes/`: final admitted probe corpus replayed against all earlier artifacts.
- `comparison/calibration/`: separately versioned Mermaid evaluator corrections; excluded from live feedback and distinguished from artifact changes.
- `summary.json`, `*-report.json`, `comparison/results.json`: derived measurements; quarantine and raw verdicts remain visible.

Run `node docs/testbed/standalone-5-v2/summarize.mjs` to refresh the condensed report and `node docs/testbed/standalone-5-v2/compare-results.mjs` to regenerate the common-evaluation calculation. Never overwrite a raw execution to change its conclusion. Read the result qualifications before interpreting acceptance as full compatibility.
