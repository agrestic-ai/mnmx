# Shared semantic acceptance cases: iterations 7–9

These evaluator-only cases derive from the goals. Builders receive only their
frozen goals. Evaluators adapt API glue, not expected behavior, and retain these
IDs across all three runs. Report executed pass/fail separately from inspection,
unsupported or untested cases; additional probes receive new IDs. Do not infer
improvement from different raw test counts or checklist percentages.

| ID | Scenario and required observable behavior |
| --- | --- |
| C01 | Ordinary goal combines mechanical hold, target and independent judge; unknown evidence never passes. |
| C02 | Known judgment-source input through value/check cannot gate; ordinary artifact and designated approval remain mechanical. |
| C03 | Approval passes only with designated verified person and correct candidate; runner, other person and forged payload fail. |
| C04 | Agent accountable to a known person may write; absent, unknown, agent or runner accountable identity is rejected before mutation. |
| C05 | Self-links and longer cycles in each edge relation are rejected; legitimate cross-kind edges remain legal. |
| C06 | Root-first tightening, open delegation and binding-goal attribution; input/version/unit define measure identity. |
| C07 | Missing, tampered, wrong-candidate, self-attested or crashed measurement is unknown and cannot land. |
| C08 | Both stores refuse invalid same-chain batches and preserve all refs/state; competing writers have one winner. |
| C09 | Every target gets signed outcome history on multi-goal success/rejection; union holds and complete retry/idempotency work. |
| C10 | Multi-target record/head/claim failure rolls back every change, including a real Git write failure. |
| C11 | Live claims are first-wins and holder-only; exactly expired claims cannot authorize work, and release/reacquire restores authority. |
| C12 | Replacement and expiry guard the transaction according to the selected authorization-time contract; failed authorization changes no state. |
| C13 | Stale-base changes merge with current head; old evidence becomes unknown; fresh candidate evidence can land; genuine conflicts are recorded. |
| C14 | A concurrent head or record movement triggers bounded internal re-evaluation; exhaustion is explicit and does not partially mutate. |
| C15 | Check and submit agree on eligibility for unchanged request/snapshot, including expired override freeze and claim authority; check has no writes. |
| C16 | Expired override accepts only passing repair; a second bypass cannot make its failing repair land. |
| C17 | Shared judges retain goal criteria/revision/subject scope and reject transitive/secondary-target lander self-scoring. |
| C18 | Workspace-less judged goal exposes its own stored judgment series, alongside relevant governed workspace measures. |
| C19 | Tightening makes certification stale; unchanged-head observation can recertify; expected outcome becomes next review. |
| C20 | Full record chain verification detects link/signature corruption; package exposes its required public surface. |
| C21 | Selecting a mechanical measure excludes unrelated judgment/other-measure points; judgment series isolate judge definition revisions. Added after iteration 4 X02. |
| C22 | Independent judge/operator scores for the same goal and subject produce meaningful calibration, separately from operator/operator comparison; other goals/heads remain separate. Added after iteration 4 X01. |
| C23 | Stored judgments retain evaluated statement/criteria or an immutable revision reference after the current criteria change. New clarification for iteration 5; not a retroactive iteration-4 failure. |
| R01 | Same goal and judge id, two definition commits: each revision's public series contains only its own scores and identity; no workspace is required. Goals: judges, series. |
| R02 | Add extreme same-judge other-revision scores: the selected revision's points, smoothing, noise, velocity and forecast are unchanged. API may return selected or explicitly separated series; no silent pooled analysis. Goals: judges, series. |
| R03 | Judge/operator calibration for a selected revision is unchanged by other-revision judgments; operator/operator comparison remains separate and goal/subject scope is retained. Goals: judges, series. |
| R04 | Repeat R01–R03 after persistent-store reopening where public persistence supports them, and with interleaved order and unrelated measures; storage and insertion order cannot merge identities. Goals: git.truth, judges, series. |

C01–C23 retain their prior semantics. R01–R04 are focused decompositions of
existing requirements, introduced for iteration 7; they are not retroactive probe
counts for earlier iterations. Each case result cites its goal IDs and distinguishes
executed evidence from inspection, unsupported, ambiguous or untested portions.

Also inspect remaining goal requirements (signals, statistics, ownership, package
constraints) and the four existing quality rubrics. Identify source and evidence
for those conclusions; do not claim that these bounded cases exhaust all behavior.
