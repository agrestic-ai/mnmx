# Judge-revision isolation: iterations 7–9

Three requested replay cycles completed November 2, 2026, with fresh builders
given only goals and separate fresh evaluators. **The focused revision-isolation
behavior passed in all three reconstructions.** Original implementation source
was preserved; these are independent reconstructions, not patches to production.

| Run | Mechanical holds | Builder tests | Fixed shared suite | Extra X01: judgments never ratchet |
| --- | --- | --- | --- | --- |
| 7 | All five pass | 48 | 27 bounded passes | Fail: signed judgments produce `{min: 2}` |
| 8 | All five pass | 35 | 27 bounded passes | Pass; mechanical control produces a proposal |
| 9 | All five pass | 30 | 27 bounded passes | Pass; mechanical control produces a proposal |

Twenty builder tests meet the mechanical minimum; forty is an aspirational
target. Counts are not a completeness percentage or evidence that more tests
automatically mean a better reconstruction.

## Fixed focus, candidate-specific API adapters

The exact same executable assertions and fixture parameters were used across
the three runs and original baseline. Only API adapters changed. Shared suite
and runner hashes are in `shared-suite/input-hashes.json`; full semantic cases
are in `acceptance-cases.md`.

| Focus case | Required observation | 7 | 8 | 9 |
| --- | --- | --- | --- | --- |
| R01 | Same judge id, different definition commits: select only each revision's scores through the public goal-series API | Pass | Pass | Pass |
| R02 | Adding other-revision records leaves the selected points and native derived analysis unchanged | Pass | Pass | Pass |
| R03 | Other revisions do not contaminate selected calibration; judge/operator and operator/operator comparisons stay distinct | Pass | Pass | Pass |
| R04 | Isolation and calibration survive real Git reopening, reverse insertion and unrelated records | Pass | Pass | Pass |

These are bounded scenarios, not arbitrary-input proofs. The inherited C01–C23
also retain explicit coverage notes. For example, transaction boundary timing was
tested differently through each public store interface; not every engine race or
backend variant was exhausted. Missing analysis capabilities in the original are
explicitly recorded, not replaced with evaluator-computed implementations.

The original baseline reports **15 pass, 9 fail, 1 unsupported, 2 untested** in
this suite while still passing its five mechanical holds and 42 shipped tests.
It is evidence, not a correctness oracle. See
[baseline findings](shared-suite/baseline-judgment.md) and
[baseline results](shared-suite/baseline-probe-results.json).

## Refinement and classification

- Before 7, the operative judge-identity and series requirements were retained.
  The test goal names exact revision selection and analysis invariance to close
  the evidence gap exposed by iteration 6. No internal API or storage key was
  prescribed.
- Iteration 7's extra X01 reproduces a different clear requirement being ignored:
  public judgment-selected analysis produces a mechanical ratchet. Before 8,
  the test goal names that signed public-path scenario; the existing prohibition
  remains unchanged.
- Before 9, no goal changes were made. Input manifests match iteration 8 exactly,
  enabling a fresh repeatability check.
- Iteration 9's prototype C12 assertion captured an entire retrying request rather
  than the failed atomic transaction. Correcting that adapter layer preserves the
  failed transaction's unchanged state and the legitimate later rejection record.
  No suite assertion, candidate source or goal was changed to obtain the pass.

See the per-goal rationales and diffs in
[7](../iteration-7/goal-refinements.md),
[8](../iteration-8/goal-refinements.md), and
[9](../iteration-9/goal-refinements.md).

## Limits and stopping

The requested revision-isolation failure did not recur in these bounded runs;
the added no-judgment-ratchet case also repeats successfully in 8 and 9.
**Full-project convergence is not established.** Author-disclosed statistical
interval limitations, inspected signal/authority gaps, and a target-only sampling
concern remain. An observed degenerate forecast is qualified in the final report.
These do not justify claiming every goal has been demonstrated or weakening the
goals to match a reconstruction.

The three-cycle budget is complete. No coached source fixes, fourth run, or
replacement of the original implementation occurred. Isolation was instructions
on a shared filesystem, not an OS sandbox. Quality scores below are independent
rubric readings, not executions of the pinned judge model.

| Run | Narrative | Essential | Focus | Fidelity |
| --- | --- | --- | --- | --- |
| 7 | 4 | 4 | 3 | 4 |
| 8 | 4 | 4 | 3 | 4 |
| 9 | 4 | 4 | 3 | 4 |

## Reproduce and inspect

Each iteration contains both source archives, their identities, exact goal
manifest, trusted measurements, evaluator adapter, raw outputs, extra probe and
classified report. Use its README's temporary-directory commands to reproduce:
[iteration 7](../iteration-7/README.md),
[iteration 8](../iteration-8/README.md),
[iteration 9](../iteration-9/README.md).

Detailed judgments:
[7](../iteration-7/reconstruction-judgment.md),
[8](../iteration-8/reconstruction-judgment.md),
[9](../iteration-9/reconstruction-judgment.md).
