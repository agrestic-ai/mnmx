# Fresh reconstruction series: iterations 11–13

User request (2026-11-04): clarify goals where needed and keep testing whether fresh agents reliably recreate Agrestic. This series has a maximum of three full cycles. Each builder and evaluator has a fresh context, with instruction-only isolation on the shared filesystem. Builders receive the frozen goals only, excluding goals/goals.test.ts; evaluators receive archives and independent stable tests. No evaluation feedback is returned to builders, and original implementation is preserved.

Before iteration 11, goals clarify mechanical-only ratchet proposals (X01, previously ambiguous), equal forecast endpoints (X18), and statement-only serving goals in drift (X19). X18/X19 were already clear requirements; their examples preserve the contract. X01 is revised effective iteration11 only. Prior iteration10 evidence is not reclassified retroactively.

`shared-suite/suite.mjs` preserves C01–C23/R01–R04. `additional-cases.md` freezes X01, X10–X16, X18–X19 and extends coverage with X20–X23. `extras.mjs` encodes shared observable assertions; candidate adapters may vary, semantic expectations do not. Any subsequent probe correction must be documented and rerun across affected candidates. Raw counts are not completeness percentages.

Convergence requires no remaining material ambiguity or required-feature failure, important executed acceptance evidence, then another fresh replay of unchanged goals. Finite coverage cannot prove all behaviors. External operational pilot goals and pinned quality judge execution are separately qualified.

All three cycles are complete. See comparison.md for same-case results and the stop decision: bounded reconstruction behavior repeats, but full reliable recreation is not established.

## Completed cycle11

Original16 mechanical holds pass; candidate6pass/10fail, with52 missing self-test demonstrations. Both pass all27 fixed cases; candidate14 extra passes, original X10/X11 fail. Fresh archive reproduction matches, source unchanged. Evaluator quality: narrative4, essential4, focus4, fidelity4, cost1, tests.faithful3. No pinned judge run. Cycle12 starts from identical goal hashes because remaining demonstration/cost gaps are clear requirements.

## Completed cycle12

Unchanged goals repeat all27stable/14extra candidate passes; original27stable/12extra pass with X10/X11fail. Mechanical6pass/10fail from36 missing named self-test entries;67tests pass. Full archive reproduction/source integrity confirmed. Full-history cost and test-faithfulness limits remain. Cycle13 clarifies omitted default selector behavior only, preserving existing IDs and adding X24; no convergence claim from bounded repetition.

## Completed cycle13 and final decision

With the omitted-selector outcome clarified, candidate passes16mechanical holds,105own tests, all27stable cases,14fixed extras and newX24; fresh archive reproduction agrees, source intact. Original still failsX10/X11 and nowX24. Evaluator quality narrative4/essential4/focus3/fidelity4/cost1/testsfaithful3; pinned judge not run. Complete tags do not repair inspected full-history processing costs or partial/misleading tests.

Stop at the announced three-cycle cap. Cycles11/12 demonstrate bounded behavior on identical inputs but fail required mechanical/quality goals. Cycle13 changes inputs, has no subsequent unchanged-input confirmation, and retains quality shortfalls. Reliable complete recreation/convergence is not established. Further prose is not justified for clear implementation failures. Per-cycle coverage maps, full105-tag final audit and comparison.md identify demonstrated and untested limits; external pilots remain untested.

Final live goal validation passed strict typecheck and126original tests (final-goal-validation.log). Root independently verified all archives/manifests/counts (root-verification.json). No original engine implementation was modified, committed or published.
