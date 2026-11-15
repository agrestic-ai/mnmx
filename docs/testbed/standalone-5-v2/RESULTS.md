# Persistent reviewer probes: results

Repair outcomes improved, with an important distinction between the saved harness verdicts and the separately calibrated comparison.

- **Raw automatic acceptance: 0/5 → 3/5 projects.** jq and Kanboard succeeded after repairs; Memcached passed its initial build. Successful repairs among initially failing projects changed from **0/5 to 2/4**. Ninja and Mermaid retain their raw `exhausted` status.
- **Same corrected evaluation: 0/5 → 4/5 final artifacts.** Replaying both series on the same corrected contract checks and seven admitted probes gives **0/5 → 3/4 successful repairs** among initially failing projects, plus Memcached's initial success. Mermaid's raw failure is an evaluator false negative; its calibrated result is recorded separately, not substituted into the frozen run.
- **Measured regressions: 6 → 0 case transitions** on that common evaluation. These are case transitions, not six distinct underlying bugs. Final results improved from **239/260 to 259/260 checks**. Counts are finite evidence, not a completeness percentage.

The treatment changed goals, evaluation and review policy together. This single five-project cohort demonstrates better measured artifacts and repair outcomes; it does not isolate the causal contribution of the harness change alone.

## Final comparison

The common evaluation uses 126 visible cases, 127 held-out cases, and seven persistent probes. Each project's old and new artifacts were tested on exactly the same corresponding cases. Mermaid uses the separately versioned semantic calibration described below.

| Project | Previous final, common checks | New final, common checks | Raw new harness verdict | New build history |
|---|---:|---:|---|---|
| jq | 59/63 | 63/63 | Pass, qualified by quarantine | Initial + 2 repairs |
| Ninja | 51/55 | 54/55 | Exhausted | Initial + 2 repairs |
| Memcached | 50/52 | 52/52 | Pass, qualified by quarantine | Initial only |
| Kanboard | 40/45 | 45/45 | Pass, qualified by quarantine | Initial + 1 repair |
| Mermaid | 39/45 | 45/45 | Exhausted on invalid held-out assertion; calibrated evaluation passes | Initial + 2 repairs |

The sole remaining failure in the common admitted corpus is Ninja rebuilding an unchanged output named `__proto__`. An ordinary output stays unchanged, while the special-name output receives a second line on the candidate; the pinned original keeps one line in both. The final review admitted this after the two-repair budget was consumed.

The calibrated fixed suites already pass on every new initial candidate. The six subsequent common-evaluation fixes therefore come from executable review probes, not from counting evaluator corrections as implementation improvements. Probe trajectories:

| Project | Admitted corpus passes by attempt | Concrete repairs |
|---|---|---|
| jq | 0/2 → 1/2 → 2/2 | Constructor field pipe composition; rejecting whitespace between dot and keyword-like property |
| Ninja | 0/3 → 2/3 → 2/3 | Timestamp propagation through nested phony edges; prototype-named variable bindings |
| Memcached | 0/0 | No admitted candidate defect; first build passes contract checks |
| Kanboard | 0/1 → 1/1 | Case-insensitive HTTP Basic authentication scheme |
| Mermaid | 0/1 → 0/1 → 1/1 | Semicolon inside a quoted node label; scope classification caveat below |

No admitted probe regressed after passing. All historical versions and every new version were evaluated against the final corpus, so later-discovered probes are compared on identical IDs rather than treated as new failures by definition. These retrospective results never entered earlier repair feedback.

## What changed in the harness

`@agrestic/harness` **0.2.0** adds optional `reviewerProbes` configuration. It pins the original public adapter, accepts standalone reviewer-written Node probes, independently executes the same bytes twice against original and candidate, and admits only stable original-pass/candidate-fail observations attached to explicitly scoped findings. Accepted source, hashes, observations and decisions are sealed and retained.

Every later candidate runs all admitted probes before the next review. A reviewer cannot waive an existing failure. After live work ends, the complete corpus also runs against every frozen candidate. The report exposes raw versus effective reviews, validation completeness, quarantine records, corpus results and matched-probe transitions. Resume validates prior stages and creates new executions instead of overwriting failures. Configurations without reviewer probes retain the previous protocol.

This cohort's command adapter automatically launches a separate fresh Sol scope adjudicator after each proposing reviewer. It checks the exact expectation against fixed requirements and the proposed probe's assertions. **Seven probes were admitted**, each supported by **two original passes and two candidate failures**. The independent audit verified all 28 admission executions and all nine retained probe/attempt pairs replayed before later reviews. All seven repair requests contain only admitted findings/probes and sanitized feedback.

**18 finding records were quarantined:** 17 ambiguous and one invalid probe. These counts include repeated concerns, not necessarily unique behaviors. Quarantined claims and review narrative were excluded from repair feedback. Passed projects remain qualified acceptance: quarantine is not proof that every concern is resolved.

Implementation evidence: [installed-package tests](runtime/installed-tests.log), **16/16 pass**; [live audit](comparison/live-audit.md); [machine-readable summary](summary.json); and each `<project>-report.json`. The generic package changes are under `packages/harness`, with setup in [the standalone documentation](../../standalone-harness.md).

## Corrected goals and evaluator findings

Each project's `goal-refinements.md` and `.diff` records the goal changes. Goals and checks were frozen before that project's first live build and remained unchanged throughout. The five upstream versions are unchanged from the first series. Four originals pass all their new baselines. Kanboard passes 21/22 per split; the recorded failures expose its inconsistent mixed-status ordering against the clarified intended invariant of one contiguous order across stored tasks. That original defect was not made normative to obtain a green baseline.

Two Mermaid evaluator assumptions remained after preflight and were found by rescoring preserved candidates:

1. Held-out loop-label metadata still named `Retry` instead of the actual `Poll until ready`, rejecting a valid combined loop label.
2. Arrow counting inspected only `marker-end` attributes, overlooking valid CSS-applied SVG markers. The initial new renderer already displayed those arrowheads. Adding duplicate attributes repaired the checker result, not demonstrated functionality.

Neither frozen inputs nor historical scores were edited. Separate calibration overlays retain exact diffs, revised case mappings, original baselines, raw logs and measurements. The final overlay counts computed marker styles with visible geometry and corrects the loop metadata. Original and all three new Mermaid artifacts pass 22/22 in both splits. Previous artifacts score 18→18→19 visible and 19→19→19 held-out. See [calibration evidence](comparison/calibration/mermaid-rendered-markers/README.md). This is why raw Mermaid acceptance and the common evaluation are reported separately.

## Remaining limitations

The scope gate is useful but fallible. Mermaid's quoted-semicolon expectation was quarantined in attempt 0 and admitted in attempt 1 under identical goals, demonstrating inconsistent semantic judgment. Several visual probes were quarantined because their DOM assumptions could reject valid alternative SVG markup; this does not establish that the underlying visual concern is absent.

Ninja's attempt-1 scope adjudicator upgraded an original-only dry-run discrepancy to `explicit`, despite the candidate satisfying the stated requirement and no executable probe being supplied. Validation correctly refused admission and marked the review incomplete, but the loop spent an extra artifact repair with no failing artifact feedback. A future change should route invalid reviewer evidence back to reviewer correction rather than consume a builder repair. The result and wasted attempt remain in the record.

jq also produced one review with an inexact goal citation. The harness rejected and sealed it; resume retried only that review, preserving the build and previous checks. No response or candidate was hand-corrected.

Read separation remains instruction-based. Probe execution, model scope judgment, finite contract checks and repeated deterministic outcomes are not a hostile-agent isolation barrier or exhaustive correctness proof. All successful runs have quarantined concerns. Goals, evaluator and policy changes confound causal attribution; another fresh replay would be needed before claiming convergence.

## Preserved record and reproduction

The rerun produced **12 candidate versions and 38 live provider sessions**: 12 Terra builders/repairs, 13 Sol proposing reviews, and 13 Sol scope adjudications, including the rejected jq review and its replacement. All seven repair builds are coached; initial builds receive only corrected goals. Held-out checks run only after each project's live sequence ends.

The earlier series is preserved byte-for-byte, with its 1,245 initial file hashes in `prior-series-hashes.json`. New immutable inputs are recorded per project. Candidate archives, failed executions, provider events, response schemas, scope decisions, probe programs, repeated execution logs, seals, and raw statuses are under `runs/`. Compatibility and admitted-corpus rescoring of old candidates uses disposable copies under `comparison/` and leaves old reports untouched.

The executed package is in `runtime/`; `runtime/distribution/` contains the distributable 0.2.0 tarball with a corrected README install filename and identical runtime source. Neither is a claim of an npm publication. [README.md](README.md) gives run/resume commands. [comparison/results.json](comparison/results.json) contains the common-evaluation calculation; regenerate with `node docs/testbed/standalone-5-v2/compare-results.mjs`. Unrelated workspace changes were left untouched.
