# Results: three further goal-replay iterations

Completed iterations 4, 5 and 6 with fresh-context builders and separate fresh
evaluators. Only frozen goals were given to builders. The original implementation
was preserved. All three reconstructions and their input manifests, reports and
probes are saved in the sibling iteration directories.

| Run | Trusted mechanical holds | Shipped tests | Independent bounded findings |
| --- | --- | --- | --- |
| 4 | All five pass | 32 | Executed C01–C20 assertions pass; extra calibration and series-isolation probes fail. Some case coverage is explicitly incomplete. |
| 5 | All five pass | 48 | Exercised portions of C01–C23 pass. |
| 6 | All five pass | 37 | 22 bounded cases pass; C21 fails because judgment definition revisions are pooled into one series. |

Test counts are not improvement scores. Twenty passing tests satisfy the
mechanical minimum; the aspirational target of forty is met only by iteration 5.
The original baseline passes five holds with 42 tests, but it is not the correctness
oracle for the stronger goals. No pinned code-review model was executed.

## Goal evolution

- **Before 4:** made judgment-input provenance explicit; clarified per-relation
  cycles, complete eligibility preview, bounded fresh-snapshot retries, passing
  repairs, and workspace-less own judgments. The user chose expiry authorization
  while ref locks are held, allowing completion afterward to cross expiry.
- **Before 5:** retained already-clear series/calibration requirements and added
  conformance expectations for their observed failures. Clarified that historical
  judgments retain the evaluated statement and criteria (or immutable references).
- **Before 6:** no changes. Byte-identical goals tested whether the successful
  bounded iteration-5 result was repeatable with another fresh builder.

Exact deltas and rationales:
[iteration 4](../iteration-4/refinements.md),
[iteration 5](../iteration-5/refinements.md),
[iteration 6](../iteration-6/refinements.md).

## Comparable behavior, with coverage limits

| Shared cases | Iteration 4 | Iteration 5 | Iteration 6 |
| --- | --- | --- | --- |
| C01–C20: mechanical gating, provenance, authorization, graphs, atomicity, claims, retry, repair, judgments and records | Executed assertions pass; untested portions retained | Executed assertions pass; partial variants noted | Executed assertions pass; partial variants noted |
| C21: isolated measure/judge-revision series | Extra X02 fails: mechanical selection includes judgment score | Selected measure and judge revision isolation pass | Mechanical selection passes; different judge definition revisions are pooled |
| C22: judge/operator and operator/operator calibration | Extra X01 fails: judge/operator records cannot meet | Pass within tested goal/head/revision populations | Pass within tested goal/head populations |
| C23: historical statement/criteria provenance | Unspecified; no retroactive failure | Historical snapshots survive criteria change | Historical snapshots survive criteria change |

Each fresh evaluator adapted public-API glue and documented the exact assertions.
Shared semantic IDs improve comparison, but differing tested variants and partial
coverage prevent a claim of fully controlled exhaustive equivalence. C21–C23 were
added after iteration 4; its X01/X02 are the related observed evidence, not a
retroactive execution of new tests.

## Outcome and stop reason

The refined goals repeatedly reproduce the tested trust, transaction, claim,
repair and history behavior. **Convergence is not established.** Iteration 6
ignores the existing judge-definition identity requirement when constructing a
series. Its stored records retain the revision, but its series selector and
trajectory do not partition by it. This is an implementation failure, not grounds
to weaken or endlessly restate the requirement.

The authorized three-cycle budget is complete. No coached fix, fourth run, or
untested post-run goal revision was applied. Statistical confidence calibration,
broader signals, owner-approval integration, arbitrary multi-process stress and
other explicitly untested variants remain outside demonstrated conformance.

See the [iteration-4 evaluation](../iteration-4/evaluation.md),
[iteration-5 evaluation](../iteration-5/evaluation.md),
[iteration-6 evaluation](../iteration-6/evaluation.md), and
[reproduction instructions](README.md). These reports distinguish executed
evidence from inspection and give separate code-quality rubric judgments.
