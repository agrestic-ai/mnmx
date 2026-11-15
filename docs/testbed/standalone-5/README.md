# Five larger-project reconstruction runs

This cohort reconstructs bounded functional slices of jq, Ninja, Memcached, Kanboard, and Mermaid from fixed, source-free goals. It uses the installed standalone `@agrestic/harness` package to launch fresh `gpt-6.1-terra` builders and `gpt-6.1-sol` reviewers automatically. It is not a claim to reproduce the complete upstream products.

Each project has pinned original evidence, a goal bundle, visible and held-out case registries, executable compatibility checks, original baseline results, and a harness config under `projects/`. Actual provider logs, responses, failed executions, candidate archives, file hashes, signed measurements, and repair transitions remain under `runs/`. `summary.json` is derived evidence; regenerate with `node docs/testbed/standalone-5/summarize.mjs`.

| Original | Pin | Visible / held-out cases | Functional scope |
|---|---|---:|---|
| jq | 1.7.1 / `71c2ab509a8628dbbad4bc7b3f98a64aa90d3297` | 24 / 25 | JSON streams, compositional filters, construction, variables, ordering, errors |
| Ninja | 1.12.1 / `2daa09ba270b0a43e1929d29b073348aa985dfaa` | 20 / 20 | Graph execution, incremental state, depfiles, command changes, parallel scheduling |
| Memcached | 1.6.32 / `8203c934bac24ff9f54e837d618c2521ef826a64` | 20 / 20 | Binary-safe text protocol, CAS, unsigned counters, expiry, framing, concurrent clients |
| Kanboard | 1.2.48 / `ab7c7f2bf2a7985de9f534425319320b00a99a9b` | 16 / 16 | JSON-RPC, task/column ordering, roles, persistence, browser login and board display |
| Mermaid | 11.12.0 / `0116b272b4b558f60ec292fb994148956287eaa1` | 16 / 16 | Flowcharts, sequence diagrams, rendered SVG labels/geometry, syntax errors |

All originals pass their final scoped baselines: 96 visible and 97 held-out cases. Initial bootstrap/evaluator failures are retained separately. jq additionally passed its upstream `make check`; Memcached passed 133 assertions in four unmodified upstream Perl test files. Those upstream assertions were run against originals only and are not included in candidate scores. Ninja's internal test executable was unavailable in the bootstrap build; this is documented rather than reported as a pass.

## Protocol

Goals and checks freeze before each project's first model dispatch. `run-input-hashes.json` records those inputs; the harness independently pins goals, checks, config, and runtime code and verifies them at every stage. Each project receives one initial build and at most two repair attempts. Failed execution/retry records do not erase earlier work. Repairs see only visible failures and the previous Sol review. Held-out checks run against **every frozen candidate after that project's live stages end** and never enter its repair feedback. This is per-project withholding, not a claim that no project's held-out evaluation starts until all five projects finish.

Sol uses the command-adapter extension in the standalone harness. `adapters/sol-review.mjs` launches a new Sol CLI session with the standard response schema and request binding, plus a public launcher for the pinned original. It asks Sol to compare every additional behavioral probe against both candidate and original, quote the applicable acceptance entry, respect exclusions, and distinguish baseline behavior from reconstruction defects. The exact prompt, CLI argv, provider thread IDs, original reference, and JSONL events are retained in each review execution. Candidate hashes are checked after review to prevent silent reviewer edits. No root agent implements or manually patches reconstruction candidates.

Isolation is **instruction-only for reads**. Agents have local filesystem access; these experiments do not provide a hostile-agent information barrier. Reviewers use workspace-write with networking to allow localhost/browser probes, but are instructed to put runtime state outside candidate directories. Built-in Terra dispatch uses its standard workspace-write sandbox; local socket self-tests may be denied even though the evaluator and Sol can run them. Such restrictions are reported separately from compatibility failures.

## Run and resume

The committed engine/harness were built from a clean `git archive` of the commit in `runtime/provenance.json`, not from unrelated dirty workspace code. Exact package tarballs and package file metadata are retained in `runtime/`. Install them in any consumer directory with Node >=22.18:

```sh
npm install --offline --ignore-scripts --no-audit --no-fund /absolute/agrestic/docs/testbed/standalone-5/runtime/agrestic-engine-0.1.0.tgz /absolute/agrestic/docs/testbed/standalone-5/runtime/agrestic-harness-0.1.0.tgz
npx --no-install agrestic-harness run /absolute/agrestic/docs/testbed/standalone-5/projects/jq/config.json --output /absolute/new-jq-run
npx --no-install agrestic-harness resume /absolute/new-jq-run
npx --no-install agrestic-harness report /absolute/new-jq-run
```

The actual consumer for these runs is `/tmp/agrestic-standalone5-runtime/consumer`. Codex CLI authentication/model access is required. Configs, review references, original adapters, and browser tooling currently contain host-specific paths. Follow each project's README to prepare its original/runtime and create a new config/reference for a different host **before** starting a new run. Do not edit pinned inputs or relocate a saved run to resume it. Original native binaries, PHP runtime, and browsers live under `/tmp`; preserve or restore them before resuming. Runtime source/package pins are retained; the current fixture is not a hermetic cross-platform container.

## Interpretation limits

Every acceptance entry has coverage in both splits; that does not prove coverage of every clause or composition. Held-out examples mostly vary values, ordering, boundaries and some topology within related scenario families. Kanboard's browser cases cover successful login/display, not every authorization path; persistence samples selected state. Mermaid's geometry checks do not prove every edge connects its intended endpoints or arbitrary layouts remain readable. Exact full-product UI and performance equivalence are excluded.

Three jq and three Ninja negative cases per split accept nonzero exit plus diagnostics. A crashing executable can receive partial credit on those cases. Whole-project green still requires positive cases, but partial scores and transitions involving these cases require qualification. Frozen checks are left unchanged; future suites should gate negative-case credit on a successful control invocation. Sol's source-grounding and comparison evidence are auditable logs, not machine-validated semantic proof; findings can still expose ambiguity in the written contract.
