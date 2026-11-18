# Live cross-run scope ledger: Kanboard and Mermaid

The installed 0.5.1 harness completed four fresh Terra builds and four successful repairs with live Sol reviews and separate Sol scope adjudication. All four runs pass their ledger-enabled gates. **This is not goal completion:** the final round-two artifacts still fail three Kanboard and two Mermaid supplemental compatibility checks. No live reviewer proposed a binding scope reversal, so this experiment does not demonstrate live conflict blocking. It does demonstrate exact history carry-forward, explicit history review, and preservation of ambiguity and diagnostic uncertainty. [Completed audit](audit.json) · [Protocol](PROTOCOL.md)

## Read the gate and compatibility verdicts together

The current harness can display the frozen run's gate verdict and all subsequently attached diagnostic failures in one response. All eight Kanboard and Mermaid attempts have supplemental results attached. For example, from the repository root:

```sh
node packages/harness/src/cli.mjs status docs/testbed/scope-ledger-live-v1/round-2/runs/kanboard
node packages/harness/src/cli.mjs status docs/testbed/scope-ledger-live-v1/round-2/runs/mermaid
```

The final gate status is `pass` for both. The final supplemental status is `known-failures` for both. Each response includes the failed IDs and observations. [Kanboard observations](diagnostics/kanboard/attempts/round-2-attempt-1/summary.json) · [Mermaid observations](diagnostics/mermaid/attempts/round-2-attempt-1/summary.json)

## Measured outcomes

Every run used unchanged goals and at most two artifact repairs; each needed one. The table combines visible, held-out and current admitted-probe cases without duplicating retained probes, which enter round two's visible suite. Legacy diagnostics are separate post-run checks, not additional acceptance gates or builder feedback.

| Project | Round | Initial gates | Final gates | Repairs | Quarantine records | Supplemental initial → final |
|---|---:|---:|---:|---:|---:|---:|
| Kanboard | 1 | 44/47 | 47/47 | 1 | 2 | 47 → 57 /62 |
| Mermaid | 1 | 43/45 | 45/45 | 1 | 2 | 49 → 52 /61 |
| Kanboard | 2 | 44/49 | 49/49 | 1 | 0 | 48 → 59 /62 |
| Mermaid | 2 | 44/45 | 45/45 | 1 | 1 | 58 → 59 /61 |

All held-out suites pass 22/22 on both attempts. No within-run pass→fail repair transition occurs in the base suites, held-out checks, admitted probes or supplemental diagnostics. Four of four initially failing runs reach acceptance, but this small adaptive experiment does not establish a general repair-success rate. All **eight artifacts** remain preserved, together with **28 distinct provider sessions: four Terra builders, four Terra repairers, ten Sol reviewers and ten Sol scope adjudicators**. The audit records actual provider session events and requested models/roles, not merely model names supplied in responses. [Per-attempt scores, transitions and provenance](audit.json)

Kanboard round one's three admitted probes cover lowercase HTTP Basic, rejecting a version-1.0 mutation and rejecting project creation without a name. Round two imports those three probes and admits two more: a JSON-RPC error for a null body and rejecting a mutation with no version member. Mermaid round one admits Unicode character integrity across wrapping; round two imports that probe. The base and persistent tests catch failures even when a fresh reviewer proposes no new actionable finding.

## What carried forward

Round two imports **five Kanboard decision records and three Mermaid records**, byte-identical to the sealed round-one exports. The imported prefixes remain unchanged. Review requests contain the complete prior ledger; each completed adjudication audits every prior expectation with its exact latest decision ID. Initial builders and repair request objects contain no evaluator scope ledger. Fixed goal files match the historical bundle; all frozen input trees and installed runtime identities verify. No reviewed revision was created. [Kanboard carry-forward](round-2/projects/kanboard/carry-forward.json) · [Mermaid carry-forward](round-2/projects/mermaid/carry-forward.json) · [Audit](audit.json)

A read of all finalized findings and history audits found no observed semantic ID evasion or silent reinterpretation:

- Kanboard's batch-array response and string-zero input-coercion obligations remain **ambiguous**, explicitly reaffirmed in the fresh second round. Round two's zero new quarantine records do not clear these inherited ambiguities.
- The missing-version expectation is distinct from explicitly declaring version 1.0: the reviewer explains that omission can trigger defaulting even when a wrong value is rejected. Null-body handling concerns an absent request object. These narrower IDs are defensible, but can fragment a broader validation failure class; structural identity checks cannot settle semantic equivalence.
- Mermaid's loop-viewport expectation keeps the same ID and exact text during evidence correction. Its `probe-assumption` disposition concerns inadequate diagnostic evidence, not exclusion of label visibility from the goals. Fresh reviewers explicitly retain that distinction. Edge-label occlusion is separately mapped from node Unicode integrity and loop viewport containment.

Across completed responses the audit finds **11 mappings, one finding reusing an existing expectation ID, zero mapping errors, zero proposed scope conflicts and zero newly recorded `unresolved` conflict decisions**. History auditing also reuses existing IDs without manufacturing duplicate findings. These counts are not proof that every obligation is resolved: Kanboard retains two ambiguous expectations, and Mermaid has unverified diagnostic claims. Mermaid's `scopeResolved: true` means no ambiguous binding decision or pending conflict in the ledger, not proof that every goal is satisfied. [Full ledger and history audit inventory](audit.json)

No challenger attempted a reversal in these runs. The experiment therefore supplies live evidence of history preservation and review, while conflict-rejection behavior remains supported by separate tests rather than a fabricated live challenge. It also does not resolve the older batch interpretation disagreement: unmapped historical findings were not silently migrated into binding ledger decisions.

## Evidence failures stayed separate from artifact repairs

Kanboard round two's first initial-review execution was rejected for a mistyped prior-decision hash (`latestDecisionId`). Its sealed execution and **two live Sol sessions** remain preserved. A bounded resume ran a fresh review/adjudication execution successfully, without consuming an artifact repair. Those failed-execution sessions are included in the total above. [Rejected execution provenance](round-2/runs/kanboard/attempts/0/review/execution-0000/review-agent-provenance.json) · [Successful history audit](round-2/runs/kanboard/attempts/0/review/execution-0001/scope-history-audit.json)

Mermaid reviewers encountered Chromium launch restrictions inside their agent sandbox. They could inspect public API output but could not establish mounted glyph visibility there. A loop-label claim entered evidence correction after a missing runnable probe, then was withdrawn as a probe-assumption when browser launch prevented measurement. Its two quarantine records concern the same expectation across those stages, not two distinct excluded requirements. Round two likewise quarantined a shortcut-edge occlusion claim whose paint-order evidence lacked mounted glyph measurement. The separate outer evaluator successfully executed browser checks; its validated Unicode probe remained enforceable despite reviewer launch limitations. [Evidence-correction response](round-1/runs/mermaid/attempts/1/evidence-review-1/execution-0000/response.json) · [Round-two diagnostic uncertainty](round-2/runs/mermaid/attempts/1/review/execution-0000/response.json)

## Supplemental compatibility and original qualification

The original baselines qualify at Kanboard **60/62**, with only the two predeclared mixed-status ordering defects intentionally corrected by the fixed goals, and Mermaid **61/61**. Original integrity verification checks **2,099 Kanboard archive members**, the historical archive pin and the FrankenPHP release-asset digest; Mermaid's copied original adapter is bound by frozen input hashes. [External-original verification](runtime/external-original-verification.json) · [Kanboard baseline](diagnostics/kanboard/baseline/summary.json) · [Mermaid baseline](diagnostics/mermaid/baseline-browser-v1/summary.json)

Before live dispatch, 17 legacy Mermaid probes needed a launch-only calibration removing `--single-process`. Original failing executions remain preserved, and new diagnostic IDs/hash pins identify the calibrated versions. Those earlier infrastructure failures are distinct from the qualified baseline and final diagnostic results, which contain **zero infrastructure outcomes**. Later in-sandbox Sol browser restrictions are also distinct from the successful outer evaluation. [Browser launch calibration](calibration/browser-launch/launch-matrix.json) · [Protocol](PROTOCOL.md)

The audit verifies exactly one complete attempts diagnostic summary per project, matching every frozen source path and identity, with no duplicate or missing targets: **eight artifacts plus two originals**. Legacy probes predate explicit scope IDs, so their assertions were not automatically promoted into ledger gates. Consequently these outcomes are not directly comparable acceptance rates to v15's broader gates.

Round-two Kanboard's remaining failures are batch responses, notification responses and exact large-integer request-ID echo. Mermaid's remaining failures are shortcut-edge label occlusion and CJK node-label overlap. In particular, the independent browser diagnostic establishes a shortcut-edge occlusion failure, while the live reviewer quarantined its own occlusion claim because its browser could not launch. A safe quarantine prevents an unsupported repair demand; it does not make the artifact correct. [Kanboard diagnostic rows](diagnostics/kanboard/attempts/summary.json) · [Mermaid diagnostic rows](diagnostics/mermaid/attempts/summary.json)

## Implication

The ledger preserves scope decisions across fresh reviewers and keeps a flawed diagnostic from becoming an exclusion. The next practical improvement is reliable reviewer browser execution with explicit capability preflight, followed by reviewed migration of legacy obligations into scope identities. Semantic mapping still needs review: matching hashes and IDs cannot detect every paraphrased obligation. Keep compatibility diagnostics visible beside ledger acceptance, and distinguish recorded scope resolution from functionality completion. These four adaptive runs, with instruction-based read isolation and unresolved interpretations, establish neither convergence nor causal superiority of the repair strategy.
