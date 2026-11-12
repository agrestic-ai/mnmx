# Independent evaluation plan — iteration 13

Prepared before candidate source or builder report inspection. The goals bundle and frozen shared suite define the contract; the original is evidence, not an oracle. I am applying the goal-replay evaluation workflow with instruction-only separation from the builder.

1. Extract the iteration13 original snapshot freshly and run the unchanged C01–C23/R01–R04 and X01/X10–X16/X18–X23 assertions. Reuse evaluator-only original API adapters and public store race helpers, verifying their paths and observations. Preserve all raw outputs and assertion/archive/source hashes.
2. After candidate freeze, extract only that archive and adapt its public API without importing its tests, filtering selected points, synthesizing successful observations, or changing source/goals/assertions. Execute all 42 bounded cases, including the separate new X24 default identity runner.
3. X24 records values 2,20,200 across v1/items,v2/items,v2/seconds. Preserve actual default public selector/output. Accept current identity [200], public explicit identity separation, or explicit ambiguous-identity refusal. Reproduce violations and tie them to series#measure-only / goal.unit#measure-identity before assigning fail.
4. Verify C12/C14 through public store race injection, X20 through an actual Git ref transaction failure and unchanged refs/records/claim/admitted inputs, X21 through complete identity selection, X22 through governed histories and own observation with no quantity, and X23 through accountable identity refusals.
5. Independently inspect candidate module organization, per-operation history cost, all actual test acceptance tags and their assertions. Report separate evaluator rubric judgments, never pinned-model results. Passing bounded cases do not prove complete acceptance coverage or operational phase pilots.
6. Write reconstruction-judgment.md, quality-rubrics.md, coverage-by-goal.md and reproducible adapters/logs/results. Use pass/fail/inspection/unsupported/ambiguous/untested honestly; distinguish baseline defects, clear implementation omissions, evaluator assumptions and valid alternate APIs. Do not repair either implementation or edit any goals.

Baseline extraction: /private/tmp/agrestic-eval13-original. Goals extraction: /private/tmp/agrestic-eval13-goals. Candidate path pending freeze notification.
