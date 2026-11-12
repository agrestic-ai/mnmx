# Experiment findings — 2026-11-10

Twenty scoped open-source libraries were reconstructed from Agrestic requirements
by fresh Terra agents and evaluated by separate fresh Sol agents. Every project
completed two cycles. Five projects received a third confirmation cycle, for 45
frozen builds total. This is a functional reconstruction experiment, not a claim
of full upstream compatibility.

## Outcome and stopping decision

The latest artifacts for 19 projects pass their declared Agrestic holds, including
independent edge probes. Regexparam remains rejected: missing optional/wildcard
URL segments leave an extra slash. The same explicit requirement failed in both
fresh builds. Its requirement and evidence remain intact; adding more prose to an
already-clear requirement is not the remedy demonstrated by this experiment.

The five third cycles confirm the refined mitt, klona, flattie and p-retry inputs,
and p-map's successful second build, without further coaching or goal changes.
All other passing projects have two consecutive passing builds. Stop at this
bounded result; no background iteration or universal correctness claim follows.
See [the case/result matrix](results.md) and each reconstruction judgment for
executed evidence, same-ID movement and remaining scope limits.

## What changed and why

| Project | Finding and classification | Response | Demonstrated outcome |
| --- | --- | --- | --- |
| mitt | Empty public Map entry after removing all listeners was unspecified; valid representation difference. | Clarified that deletion and an empty handler list are both allowed. | Revised requirements passed cycles 2 and 3. |
| klona | Sparse-hole ownership was unspecified; valid representation difference. | Clarified length/indexed values must remain, while holes may remain or become own undefined values. | Revised requirements passed cycles 2 and 3. |
| flattie | Empty leading key prefix separator behavior was silent. | Specified the observed empty-prefix contract with a synthetic example. | New named empty-prefix probe passed cycles 2 and 3. |
| p-retry | The term invalid retries did not settle null handling; initial extra probe assumed too much. | Recorded ambiguity separately; specified null/undefined default to 10 and enumerated invalid values. | New N01 passes cycles 2 and 3. The first artifact rejected null, but that is not retroactively labeled a failure. |
| p-map | Rejection with undefined disappeared in aggregate-error mode; clear requirement ignored in cycle 1. | Retained goal unchanged and preserved E03. | Identical E03 passes fresh cycles 2 and 3. This improvement is builder variability, not evidence that a goal edit caused it. |
| regexparam | Missing optional/wildcard injection leaves a slash; clear requirement ignored. | Retained goal and case C10 unchanged. | C10 fails in both cycles; latest artifact remains rejected. |
| original mri | Repeating a flag through different alias spellings loses a later value. | Preserved this original baseline defect; did not copy it into goals. | Rebuilt mri passes the alias/repetition requirement in both cycles. |

The exact regexparam reproduction is `inject('/a/:id/:opt?/*', {})`: required
`'/a/:id'`, observed `'/a/:id/'`. See its cycle-2 judgment and stable C10.

Refinement diffs and rationale are retained under each affected project's
iteration-1 directory (p-retry's exact diff is also in its evaluation directory).
Iteration inputs are immutable; the latest project-level bundles hold the revised
requirements. Compatibility choices preserve observable goals while allowing
implementation freedom; no acceptance was weakened to hide a failed requirement.

## Harness improvements

The new runner validates real Agrestic goal specs, attests independent case
results, and calls `Engine.check`. Every mapped case must pass before its entry
is demonstrated. Missing, ambiguous, inspection-only or unsupported results cannot
silently become passes, and supplemental failures can block a green stable suite.

Sol's separate audit reproduced stale report behavior and improved the runner to
bind assessments to evidence, probe/log manifests, artifacts, suites, engine
source and harness version. Reports now refuse to display stale verdicts. Freeze
operations verify extracted file manifests; identity changes are checked again
when gating and reporting. See [the audit](harness-audit.md) for executed tests
and the trust boundary. These are harness changes; no core engine defect was
established, so core engine code was not changed for this experiment.

Validation: all 170 repository tests pass (166 existing plus four new harness
regression tests), and `npm run typecheck` passes. Logs are in `engine-baseline/`.
The pre-existing working-tree changes were preserved and recorded before work.

## Limits

- The 20 projects are small JavaScript libraries, largely from three upstream
  authors. This does not establish performance on complete applications, visual
  design, other languages or stateful services.
- Each project's inventory states included APIs and exclusions. Independent
  scoped baseline suites ran; full upstream suites and packaging compatibility
  were not claimed.
- Builders received requirements only, but isolation was instructional on a
  shared filesystem. Several unrelated projects shared each fresh agent context.
- Sol qualitative judgments are separate from executed cases. Self-authored
  builder tests are not independent acceptance evidence.
- Local ephemeral signing keys attest imported evaluator evidence. The engine
  does not execute models, verify their authorship, or produce production CI
  provenance here. This benchmark uses checks rather than landing upstream code.
- Passing finite probes demonstrates those observations, not completeness over
  every possible input. Raw counts from different project suites are workload
  totals, not a quality percentage.

## Follow-up: feedback-assisted repair

The [reference loop proof](projects/regexparam/feedback-loop/README.md) subsequently repaired the preserved regexparam failure in one Terra attempt. All 14 unchanged independent cases pass. This is a separate feedback-assisted run; the goals-only findings and failed artifacts above remain unchanged.
