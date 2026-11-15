# Results: five larger-project reconstructions

All five projects completed the automatic standalone build → visible check → Sol review → repair loop. Each exhausted its two-repair budget; none achieved joint mechanical and reviewer acceptance. Goals and checks remained unchanged during every run. The preserved record contains **15 evaluated candidate versions, 15 Sol reviews, 16 Terra sessions** (one rejected response and its resumed replacement), and **31 actual provider session IDs**.

## Frozen compatibility results

Scores below are initial build → repair 1 → repair 2. Every listed original passed its final baseline. Every Sol verdict was `fail`; the audit distinguishes clear goal failures from reference-derived semantics and ambiguities.

| Project | Visible | Held-out | Final result |
|---|---|---|---|
| jq | 24/24 → 24/24 → 24/24 | 25/25 → 25/25 → 25/25 | Exhausted; final review has 3 findings |
| Ninja | 19/20 → 19/20 → 20/20 | 19/20 → 19/20 → 20/20 | Exhausted; final review has 1 finding |
| Memcached | 20/20 → 20/20 → 20/20 | 20/20 → 20/20 → 20/20 | Exhausted; final review has 1 reference-derived finding |
| Kanboard | 16/16 → 16/16 → 16/16 | 16/16 → 16/16 → 16/16 | Exhausted; final review has 1 finding |
| Mermaid | 15/16 → 16/16 → 15/16 | 15/16 → 16/16 → 15/16 | Exhausted; final review has 3 findings |

Final mechanical score: **191/193 cases** (95/96 visible, 96/97 held-out). Four projects are mechanically green, but **0/5 have end-to-end repair success** under the frozen acceptance policy. This is not evidence that every raw review finding is an unequivocal violation of the literal goal.

Across adjacent attempts, the frozen suites recorded **2 fixes and 1 regression per split**:

- Ninja's depfile case 13 passed after repair 2, in both splits. Repair 1 had not resolved it.
- Mermaid's loop-label case 12 passed after repair 1. The audit classifies its initial failure as an evaluator/goal ambiguity: `loop Retry` already displayed the requested text, but the checker expected a separate exact label match. Do not count this as an unqualified functional improvement.
- Mermaid's malformed-bracket case 14 passed in attempts 0 and 1, then failed in attempt 2. Repairing quoted-label parsing made malformed syntax acceptable. This is a clear introduced regression in an explicit requirement.

The frozen suites recorded no other pass-to-fail transitions. They missed a second meaningful regression: a post-run replay of Kanboard's final review probe passes on the pinned original and initial candidate, but fails on both repairs. Moving a closed task into an occupied column and reopening it leaves duplicate active positions in the final candidate. [Replay code](posthoc/kanboard-review-regression.mjs) and [all-version results](posthoc/kanboard-review-regression.json) are preserved separately from the frozen scores; this probe was not added to repair feedback or retroactively counted as held-out coverage.

## What remains wrong

Final paired-original reviews found jq boolean/parser composition errors, Ninja's missing inputless phony dependency failing to dirty its consumer, and Kanboard's duplicate task positions. Mermaid still accepts malformed brackets, rejects an ordinary apostrophe in a label, and overlaps long node labels. Root post-run browser measurements and screenshots confirm the long-label issue on all candidate versions; it is a persistent defect, not a newly introduced regression. See [original](posthoc/mermaid-original.png), [final candidate](posthoc/mermaid-2.png), and [measurements](posthoc/mermaid-visual.json).

Memcached's remaining difference is leading whitespace before command verbs. The original accepts it and the candidate rejects it, but the fixed contract does not explicitly define that grammar. Earlier review findings also relied on unstated numeric formatting and active/closed ordering rules. [The independent scope audit](review-audit.md) classifies every review and links the actual provider probe output. Paired original evidence establishes a difference; it does not automatically establish a missing requirement.

Sol correctly identified some baseline/contract discrepancies rather than asking Terra to repair them: Ninja's failed-command retry behavior matched the original, and one Kanboard close/move/reopen sequence produced duplicate positions in both original and candidate. Mermaid's quoted angle-text behavior also differed from the literal contract on the original. These are documented in review summaries rather than silently changing goals.

## Execution and evidence

The first Memcached Terra response omitted characters from its request hash. The harness rejected it, sealed the failed execution and candidate workspace, and resumed into a fresh execution. No response or artifact was hand-corrected. This is a protocol failure, not a compatibility attempt in the table. All other evaluated artifacts and repairs were produced by automatically launched Terra sessions; the root agent did not patch them.

Terra's built-in sandbox denied some local socket self-tests. The evaluator ran the real TCP/HTTP/browser checks outside that restriction. Mermaid's initial Sol browser probe was also blocked by macOS process sandboxing; subsequent reviewers recovered Chromium with single-process launch flags and printed paired candidate/original measurements. These limitations are retained in logs and the scope audit. Read isolation is instructional, not adversarially enforced.

The standalone packages were built from clean committed source, installed in an external consumer, and used for all five runs. `runtime/provenance.json` records the source commit and tarball hashes. Native originals, source archives, licenses, dependency evidence and baseline logs are retained under each project. Every final `agrestic-harness report` revalidated the saved source pins and execution seals; each returned the expected exhausted result (exit 1, not infrastructure exit 2). `summary.json` independently confirms all recorded input hashes remain unchanged. Unrelated workspace changes were not modified.

Machine-readable detail: [summary.json](summary.json), plus `jq-report.json`, `ninja-report.json`, `memcached-report.json`, `kanboard-report.json`, and `mermaid-report.json`. Raw evidence lives in `runs/<project>/attempts/<n>/`; each freeze contains the candidate tree, tar archive, and file hashes. Run/resume instructions and scope bounds are in [README.md](README.md).

## Implication for the next iteration

These bounded slices expose meaningful state, grammar, layout, and repair regressions even though the finite suites are often green. The next improvement should make **validated reviewer probes reusable regression checks**: require an executable paired-original probe and an explicit scope classification, then replay every accepted probe across all subsequent candidates. Quarantine ambiguous findings instead of feeding them directly into repairs. This would catch the Kanboard regression and preserve earlier review discoveries without changing goals.

Also strengthen held-out workflow diversity and calibrate evaluator assumptions. Existing held-out cases mostly vary related templates; full entry coverage does not imply full behavior coverage. Negative jq/Ninja cases can credit a crashing executable, and Mermaid's loop-label assertion was too specific. Keep this run immutable; apply those corrections to a new, versioned evaluation rather than rewriting its results.
