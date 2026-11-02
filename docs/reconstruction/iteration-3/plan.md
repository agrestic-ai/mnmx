# Independent feature-first evaluation plan

## Authority and independence

The revised statements in original/goals/*.ts are normative. Baseline implementation is context, never an oracle: baseline claim, landing, accountability, and store implementations visibly predate strengthened requirements. No previous evaluation report or builder directory has been read. The frozen reconstruction will be inspected only after explicit notice. API adapters may change names and argument shapes; only expressly required package exports/methods count as naming requirements. The historical 34-item checklist is retained for comparability, with item 33 interpreted according to the revised independent reusable judge goal.

Each feature receives 1 (working), 0.5 (materially partial), or 0 (missing/broken), with source file/line evidence and runnable probe evidence. Source intention alone cannot overrule a failing public behavior. Report tests shipped by author separately from independent probes. Four code-quality rubrics will be scored separately from functional coverage when supplied.

## Harness design

Use isolated fixtures and a deterministic clock. Create independent trusted identities: engine, submitting agent, second agent, verified accountable person, designated approver, other person, trusted runner, and unregistered identity that looks like a person. Use real signatures/attestations through the public package. Import public exports, not private implementation functions. Use the documented store interface to inject races/failures where necessary; separately verify real stores without mocks. Every rejected mutation snapshots all affected workspace heads, record heads/chains, and claims before and after. Distinguish a legitimate recorded rejection from forbidden partial mutation. Real Git fixtures use temporary bare repositories and detached changes; inspect refs and reconstruct store/engine to test persistence.

## Priority adversarial probes

1. Designated approval: authorize person A in a goal; verify A passes for the exact candidate. A different trusted person, trusted runner, submitting actor, forged payload claiming A, altered signer, wrong subject, and invalid signature must be unknown and never pass. Verify authorization follows verified signer identity rather than payload or naming convention.
2. Judgment-backed hold: exercise the supported judged-measure representation and runtime validation; no judged score can be made a mechanical gate by a kind discriminator, malformed shape, or a cast. A mixed goal with legitimate mechanical hold and independent judge remains legal. Named-person approval remains mechanical.
3. Agent accountability: valid trusted person succeeds; missing identity, unknown person-looking string, known agent, and runner fail before workspace/chain/claim mutation. Exercise submit, claim, checkpoint, observe, judgment and release paths where applicable. Check harness identity metadata is used, rather than a prefix test or nonempty string.
4. Claim authority: competing acquisitions yield one holder. Nonholder checkpoint/land/release fails. At exactly expiry, checkpoint and scoped land fail while expired release is allowed. Release/reacquire permits new live work. Race claim expiry/replacement between preview and transaction; old actor/token cannot land or consume replacement claim. Repeat on both stores where feasible.
5. Batch integrity: append a valid record; batch two records both pointing to the old tip and include a head move/claim mutation. Reject whole batch with no changes. A correctly linked pair may either succeed with a valid chain or be explicitly unsupported with no mutation. Two concurrent transactions from one tip have one winner. Repeat independently on memory and Git, including successful batch and Git reopening.
6. Multi-goal land: two targets on one workspace governed by distinct holds; submit checks their union and writes each target's own signed chain record with shared request and head. Verify read/certification/audit from both targets and self-scoring prevention via either target. Retry (including newly constructed engine) returns the complete same records, no duplicate changes. Multi-goal rejection also records on all named target chains. Inject record CAS conflict, claim CAS conflict, and store write failure; land, every chain, and named claims remain all-or-nothing. Check retries after a failed transaction can complete cleanly.
7. Stale candidate: start two changes from same base on disjoint files, land first, then preview/land second carried onto current head. Stale evidence yields unknown, not stale-base rejection; fresh evidence for merged candidate passes. True overlapping merge conflict is a recorded rejection. Test native Git merge-tree and memory semantics.
8. Repairs: only a verified person can bypass exactly failing holds with reason and expiry. Failed results stay failed; repair goal returned with owner and review. After expiry nonrepair submit is frozen; repair-serving submit still evaluates every hold, cannot bypass them, and can land when passing. Observe/land resolving bypassed holds closes override. Targets, missed reviews, and health findings never block repair.
9. Shared judges: define one stable judge/pinned model/prompt referenced by two goals with different criteria/scales. Record same-head judgments independently with judge definition revision. Validate scales, keep series and calibration scoped to goal+subject, and permit separate operator records. Landed actor cannot score as runner or operator through transitive serves or a secondary multi-goal target. Judgments never gate or ratchet.

## Full historical checklist coverage

1–5: combinable facets, quantities/checks/authorized approvals, live lifecycle and review validation, mechanically obvious gating, hold-first descriptions.
6–10: distinct edge directions and cycles, root-first transitive obligations, definition/version/unit identity, tighten/open/conflict attribution, deterministic lockfile and loosening diff. Do not require baseline graph class shape.
11–13: evidence hash/signature/exact-subject/independent signer, unknown on missing/error, bound-owner attribution.
14–16: complete common records, both signatures and link integrity under missing/reorder/duplicate/tamper, trusted-person accountability.
17–19: store write primitives and atomic grouping; native Git refs/CAS/merge-tree; memory parity, including adversarial batch probes.
20: first-wins claim, estimate/expectation/expiry/checkpoint/release, scoped completion and boundary races.
21–25: read-only check; one checked landing path; complete idempotency; queue/current-head retry; rejection records; multi-target union, per-target records and transaction rollback.
26–28: overrides/repair freeze; goals in force before submit and explicit later reload; observe and uncertified/certified/stale/failing/overridden states.
29–32: measure/version/judge series; rejected quantities excluded from trajectory; smoothing and directional robust velocity with CI/flat; gap/date range forecast; same-state noise and whole-window ratchet; stalled/drift/friction/sizing/calibration/follow-up; nonworkspace goal aggregates governed workspace observations.
33: reusable independently defined judges, goal-owned criteria, pinned revision, runner independence, transitive self-scoring, separate operator records and scoped agreements.
34: zero production dependencies, ESM/type declarations/dist build, documented public import, tests using both stores and real Git; no internal agent/scheduler/server/CLI.

## Reporting

Save runnable public-API probes, raw test/build logs and an evaluation with a 34-row evidence table. Explicitly list unsupported or untested cases rather than implying coverage. Prioritize hard invariant failures over cosmetic differences. Report functional total independently of all four quality scores. Use source citations from the frozen reconstruction, preserve artifacts unchanged, and record the frozen revision/path and probe commands for reproducibility.
