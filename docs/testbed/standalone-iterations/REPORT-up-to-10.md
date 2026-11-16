# Ten further fixed-goal cohorts

**Final result:** V15 passes all five projects and **328/328 checks** on the final shared corpus, compared with **317/328 for v5** and **314/328 for v6**. All preserved attempts were rescored against the same corpus with no infrastructure outcomes and unchanged source inputs. This establishes measured repair progress, not convergence or a causal advantage for the repair strategy. [Canonical comparison](common-corpus-v15/comparison.json)

The user authorized up to ten further five-project cohorts, v6–v15. All ten cohort slots have been used, including the interrupted v11 cohort. The paired Ninja pilot and separate Kanboard recovery are auxiliary coached experiments, not fresh cohorts or resets of that cap. All five goal bundles in v6–v15 were checked byte-for-byte against v2 and match. Each run retains the two-artifact-repair budget, fresh Terra builders, independent Sol reviews, held-out checks and immutable attempts. [Budget](further-budget.json)

The first four cohorts and the final v15 cohort recorded 5/5 raw final passes, but new probes, intervening product failures and a cross-cycle scope disagreement prevent a convergence claim. The process stopped at the ten-cohort cap, not because convergence was established. Most successful artifacts were repaired with visible feedback; those are coached successes, not goals-only rebuild successes.

## A material scope inconsistency

Kanboard's batch-request obligation changed interpretation across fresh reviews even though its goal did not change. The acceptance entry begins **“Serve JSON-RPC 2.0 at POST /jsonrpc.php”** and says **“Echo request id on success”**. The README illustrates one request object; it does **not** explicitly exclude batches or waive standard error codes. [Frozen goal](../standalone-5-v12/projects/kanboard/goals/goals.json) · [Frozen README](../standalone-5-v12/projects/kanboard/goals/README.md)

- V6 adjudication: **“The scoped contract describes single-object requests and leaves batch handling unspecified.”** The batch finding was quarantined as goal ambiguity. [V6 response](../standalone-5-v6/runs/kanboard/attempts/0/review/execution-0000/response.json)
- V7 adjudication: **“They do not clearly require accepting an array of requests in one POST.”** The same obligation remained quarantined. [V7 response](../standalone-5-v7/runs/kanboard/attempts/0/review/execution-0000/response.json)
- V12 adjudication: **“The written JSON-RPC 2.0 requirement covers batches of valid calls and requires each response to preserve its request ID.”** A batch probe became explicit and was admitted; a separate probe required parse-error code `-32700` with null ID. Both remain failing in the v12 final artifact. [Batch finding](../standalone-5-v12/runs/kanboard/attempts/2/validation/execution-0000/proposal-000/finding.json) · [Parse-error finding](../standalone-5-v12/runs/kanboard/attempts/2/validation/execution-0000/proposal-002/finding.json)

Independent interpretation: naming JSON-RPC 2.0 is a reasonable basis for incorporating its standard behavior. The specification distinguishes malformed JSON (`-32700`) from an invalid request object (`-32600`) and requires a null response ID when the ID cannot be determined. Its batch section permits clients to send arrays and describes corresponding server responses using “should”/“SHOULD”, so that obligation has a different normative strength from an unconditional MUST. A single-object example is not an explicit batch exclusion. Thus the v12 readings are defensible—especially the parse-error distinction—but the earlier single-request-only reading was never a clearly stated exclusion. This is an unresolved interpretation and policy-consistency problem, not proof that either the old quarantine or new admission must be correct. [JSON-RPC 2.0 specification, §§5–6](https://www.jsonrpc.org/specification)

**Current corpus acceptance is conditional on the v12 interpretation.** Preserve all admissions and historical verdicts, but identify these probes separately when interpreting the final comparison. Passing the corpus cannot settle the contract interpretation. The current history mechanism preserves decisions within a run; fresh cohorts carry probes but not a binding cross-cycle scope decision. The next improvement should persist scope decisions, their goal hashes, rationale and explicit reconsideration history—not merely probe programs. [Earlier scope audit](scope-audit-v6-v7.md)

## Contemporaneous results

These are each cohort's raw outcomes on its own then-current corpus. “Repairs succeeded” counts projects that began failing and reached full measured acceptance. “Regressions” counts failing case transitions in that cohort's final probe corpus, not later discoveries. Counts are not directly comparable improvement rates because probes accumulated and one evaluator was calibrated.

| Cohort | Harness | Raw project passes | Artifact versions | Repairs succeeded | New admitted probes | Repair regressions |
|---|---|---:|---:|---:|---:|---:|
| v6 | 0.4.0 | 5/5 | 10 | 4 | 3 | 1 |
| v7 | 0.4.1 | 5/5 | 10 | 4 | 5 | 0 |
| v8 | 0.4.2 | 5/5 | 9 | 4 | 3 | 0 |
| v9 | 0.4.2 | 5/5 | 10 | 4 | 1 | 0 |
| v10 | 0.4.2 | 4/5 | 12 | 3 | 5 | 1 |
| v11 | 0.4.2 | 1/5; one interrupted | 11 | 0 | 9 | 1 |
| v12 | 0.4.2 | 4/5 | 10 | 3 | 4 | 0 |
| v13 | 0.4.2 | 4/5 | 11 | 3 | 5 | 0 |
| v14 | 0.4.2 | 4/5 | 12 | 3 | 4 | 1 |
| v15 | 0.4.2 | 5/5 | 10 | 4 | 4 | 1 |

V6–v15 preserve **105 artifact versions and 306 provider sessions**, with 43 new admitted probes and 113 quarantined findings across attempts. The five observed Ninja repair regressions occurred in v6, v10, v11, v14 and v15. V6, v10, v14 and v15 repaired their regressions later in the same run; v11's final state-history regression remains. All ten saved summaries report unchanged pinned inputs. [V6](../standalone-5-v6/summary.json) · [V7](../standalone-5-v7/summary.json) · [V8](../standalone-5-v8/summary.json) · [V9](../standalone-5-v9/summary.json) · [V10](../standalone-5-v10/summary.json) · [V11](../standalone-5-v11/summary.json) · [V12](../standalone-5-v12/summary.json) · [V13](../standalone-5-v13/summary.json) · [V14](../standalone-5-v14/summary.json) · [V15](../standalone-5-v15/summary.json)

V10 Mermaid still accepts a malformed node declaration. V11 jq accepts malformed filter syntax, Ninja loses command-history behavior in a state-file collision, and Mermaid has a failing shortcut-edge label-visibility probe. V11 Kanboard is interrupted rather than scored as a product pass/fail. V12 Kanboard exhausts on the two disputed protocol obligations above. V13 Mermaid fails at a Unicode wrapping boundary: splitting an emoji's UTF-16 surrogate pair produces SVG that Chromium cannot parse. V14 Mermaid still clips a self-message label; the admitted probe compares actual painted glyph pixels, unlike earlier rectangle-only assumptions. V14 Ninja's first repair introduces a state-file collision with the parent directory of a declared output; its second repair fixes it. These are continuing generalization failures despite broader repair guidance and available regression programs. These observations remain tied to their archived artifacts; fresh later successes do not repair an older artifact retroactively.

Scope evidence also improved in v14: a previously quarantined Mermaid overlap probe was corrected to compare individual rendered character ranges and distinguish lookup failure from overlap. Its later admission was an evidence correction for an explicit goal, not a silent promotion of a goal-ambiguity finding. Conversely, v13's admitted Kanboard notification probe continues the broad JSON-RPC incorporation interpretation, and v14's admitted large numeric request-ID probe interprets the explicit echo-ID rule without an unstated safe-integer bound. These should be recorded in the scope ledger with their rationale. They are not automatically invalid because the contract omits their examples; the unresolved issue is consistent adjudication across cycles. [V13 admissions](../standalone-5-v13/summary.json) · [V14 admissions and corrected probe](../standalone-5-v14/summary.json)

V15 repaired all four initially failing projects, including a newly observed Ninja regression where internal state overwrote a command-created side-effect file. Its four new admissions also cover jq string construction inside `map`, a zero-argument Kanboard request without a `params` member, and a long Unicode loop label in Mermaid. This last cohort still discovered new obligations or new examples of existing failure classes and retained 11 quarantined findings; 5/5 raw acceptance is therefore qualified. [V15 evidence](../standalone-5-v15/summary.json)

## What the harness changes demonstrated

- **0.4.0 — failure-class guidance.** Repairs identify the cause, audit related behavior against existing acceptance entries, make a general fix and write a diagnostic `REPAIR-REPORT.md`. Initial builds and reviews receive no strategy guidance. The default targeted strategy, acceptance rules and repair budget remain available unchanged.
- **0.4.1 — executable visible evidence in repair feedback.** An explicit hash-bound `repairChecks` allowlist discloses registered visible probe sources only during repairs, including passing regressions. Held-out cases and quarantined claims remain excluded. Repair-only network access enables server/browser self-checks; it permits general network access, not only loopback. V6 reports exposed missing inherited source and `listen EPERM` limitations. V7 confirmed that inline source alone was still awkward to execute. [V6 boundary](failure-class-series/PROTOCOL.md) · [V7 boundary](failure-class-series-v2/PROTOCOL.md)
- **0.4.2 — materialized programs and command manifest.** The same approved bytes are written outside the editable artifact with exact command arrays, hashes and an integrity-checked manifest. Actual v8 provider command logs show jq, Ninja, Kanboard and Mermaid repairs invoking those programs, and their directories remained unchanged. This demonstrates the handoff works; self-reported results still cannot substitute for independent frozen-artifact acceptance. [Executed handoff proof](materialized-handoff-proof-v8.json) · [Runtime protocol](failure-class-series-v3/PROTOCOL.md)

The batch runner carries validated discoveries, qualifies originals, resumes bounded interruptions and preserves command evidence. Runtime/helper changes occur only at new batch boundaries; prior source snapshots, configurations and attempts remain available. Three probes discovered by the paired Ninja experiment were imported through a verified external-admission manifest rather than lost outside the cohort history.

## Paired Ninja pilot: no strategy superiority established

Both arms imported the identical failed v5 Ninja artifact, used fixed goals/checks and allowed two coached repairs. The original passes the union corpus's 66 checks. [Pilot report](../standalone-paired-repairs-v1/REPORT.md)

| Arm | Raw outcome | Repairs used | Common initial | Common final | Regressions |
|---|---|---:|---:|---:|---:|
| Targeted | Pass | 1 | 62/66 | 65/66 | 0 |
| Failure-class | Exhausted | 2 | 62/66 | 64/66 | 0 |

Neither final artifact passes the union corpus. Targeted misses a deep graph; failure-class misses two related trailing-slash variants. This one pair does **not** establish that the new strategy improves repairs, nor that it worsens them: reviews discovered different cases, feedback/opportunities differed and model outputs are stochastic. Across cohorts, strategy, probe delivery, permissions and the corpus also changed, so their effects cannot be separated causally.

The failure-class arm independently demonstrated the evidence-correction loop: two reviewer-only correction rounds operated on the same frozen initial artifact, then quarantined a disputed probe that failed on the original. No builder repair was consumed. This proves budget separation, not the correctness of the disputed behavior. [Live correction proof](../standalone-paired-repairs-v1/live-evidence-correction-proof.json)

## V11 Kanboard: evaluator calibration and preserved recovery

The inherited null-request probe twice labeled a controlled target crash as `infrastructure: fetch failed`. Its authenticated control had succeeded; the subsequent candidate crash was reproducible. The pinned original passed. The runner stopped after its bounded resume and preserved both failed executions; v11 remains interrupted. [Raw status](../standalone-5-v11/runs/kanboard/status.json)

A separately versioned probe now classifies recognized connection loss or ordinary target exit after readiness as a behavior failure, while permission/resource/tool errors and uncertain failures remain infrastructure. The exact v11 artifact fails the corrected probe twice, the original passes twice, and synthetic crash/disconnect, structured-error, HTTP-500 and unavailable-loopback controls distinguish those paths. V12 adopts the revised case ID and source before freezing its inputs; goals and historical evidence are unchanged. [Calibration proof](calibration/kanboard-crash-classification/README.md) · [V12 input proof](../standalone-5-v12/calibration/final-verification.json)

A separate source-mode run imported the exact v11 candidate and used its previously unspent repair budget. Its visible result moved from 23/33 to 33/33 after one Terra repair, with held-out checks 22/22 before and after. It passed with four quarantined findings. This is a successful coached recovery under corrected evaluation, not a fresh cohort or a retroactive v11 pass. [Recovery protocol](../standalone-kanboard-recovery-v1/PROTOCOL.md) · [Recovery status](../standalone-kanboard-recovery-v1/run/status.json)

## Final shared-corpus comparison

The completed overlay applies one final evaluator/probe corpus to every preserved v5–v15 artifact. It preserves each raw status, including interrupted v11 Kanboard, while measuring its frozen candidate under the calibrated evaluator. The canonical report verifies `sourceInputsUnchanged: true`; all baseline and candidate checks have zero infrastructure outcomes. The five originals qualify: jq 73/73, Ninja 80/80, Memcached 52/52, Mermaid 61/61 and Kanboard 60/62. Kanboard's two failures are the predeclared visible/held-out mixed-status ordering defects that the fixed goals intentionally correct, with no unexpected original failures. Thus the original baseline is **326/328 qualified**, not a claim that every original passes every check. [Canonical comparison and baseline evidence](common-corpus-v15/comparison.json)

| Cohort | Common initial checks /328 | Common final checks /328 | Common final projects /5 | Successful repairs /4 initially failing | Sensitivity final checks /326 |
|---|---:|---:|---:|---:|---:|
| v5 reference | 289 | 317 | 1 | 0 | 316 |
| v6 | 289 | 314 | 1 | 0 | 313 |
| v7 | 286 | 319 | 2 | 1 | 319 |
| v8 | 288 | 316 | 2 | 1 | 315 |
| v9 | 290 | 318 | 2 | 1 | 318 |
| v10 | 281 | 321 | 3 | 2 | 321 |
| v11 | 279 | 311 | 1 | 0 | 310 |
| v12 | 285 | 323 | 3 | 2 | 323 |
| v13 | 281 | 326 | 3 | 2 | 324 |
| v14 | 271 | 327 | 4 | 3 | 325 |
| v15 | 284 | 328 | 5 | 4 | 326 |

Every cohort has only one initially accepted project, Memcached. Across v6–v15, **16/40 initially failing project runs reach final common-corpus acceptance**, versus 32/40 under their contemporaneous raw gates. The final cohort repairs 4/4, but its initial 284/328 remains below v5's 289/328. The gains are in coached final artifacts; this does not demonstrate better fresh goals-only reconstruction. The final shared corpus also exposes failures missed by earlier raw passes, without rewriting those historical results. [Common summaries](common-corpus-v15/comparison.json) · [Raw summaries above](../standalone-5-v15/summary.json)

| Project | V5 final | V6 final | V15 initial | V15 final | V15 common acceptance |
|---|---:|---:|---:|---:|---|
| jq | 71/73 | 71/73 | 65/73 | 73/73 | Repaired |
| Ninja | 75/80 | 77/80 | 65/80 | 80/80 | Repaired |
| Memcached | 52/52 | 52/52 | 52/52 | 52/52 | Initial pass |
| Kanboard | 59/62 | 59/62 | 45/62 | 62/62 | Repaired |
| Mermaid | 60/61 | 55/61 | 57/61 | 61/61 | Repaired |

The common replay confirms **five pass→fail repair transitions**, all in Ninja: v6 attempt 0→1 (`db20bc18…`, command-change), v10 0→1 (`fcd177b8…`, graph), v11 1→2 (`5342ad61…`, command-change), v14 0→1 (`d707862c…`, incremental) and v15 0→1 (`b7738c56…`, incremental). Four recover within their own run; v11 remains failing. The v6–v15 overlay records 374 fail→pass case transitions; these are transition events, not distinct bugs or independently sampled successes. Cross-cohort differences compare fresh builds and must not be conflated with within-artifact repair regressions. [Per-attempt rows and transition maps](common-corpus-v15/comparison.json)

The separate **interpretation sensitivity** excludes only Kanboard batch probe `review-effdf50d917f037e269f7fde` and parse-code probe `review-837d937933c126a8164c5047`, resolving their retained IDs/hash aliases. It recomputes scores, acceptance, transitions and original qualification from saved rows without executing checks or changing goals, raw statuses or canonical acceptance. The source comparison is SHA-bound and all read evidence remained unchanged. V15 becomes **326/326**, v5 **316/326**, and v6 **313/326**; every cohort's initial/final project acceptance and successful-repair count stays the same, as do all five regression transitions. Kanboard v12 still fails two other final-corpus checks, so removing its two disputed raw failures does not grant common-corpus acceptance. The sensitivity original baseline qualifies at **324/326**, retaining the two documented ordering defects. This limited sensitivity does not resolve other protocol-scope questions. [Sensitivity report](common-corpus-v15/scope-sensitivity.json)

The shared corpus is adaptive and includes tests learned during these runs. It is a consistent retrospective comparison, not an independent future holdout or a full-project compatibility percentage. Its acceptance remains conditional on the scope interpretation documented above.

## Limits and next step

No full reconstruction or convergence claim is justified while material scope questions and probe-quality gaps remain. These are constrained functional slices of jq, Ninja, Memcached, Kanboard and Mermaid; visual fidelity and complete upstream compatibility are not established. Fresh goal-only builds, coached repairs, source-import pilots, evaluator fixes and self-tests must remain distinct. Native/browser dependencies are host-specific, and read isolation relies on instructions rather than an adversarial sandbox.

The strongest current next step is a durable cross-cycle scope ledger. Bind each decision to the goal bytes and tested expectation, carry it into new reviewers, and require an explicit adjudicated revision before a previously ambiguous obligation becomes an acceptance gate. Preserve later evidence alongside the earlier reasoning. Continue measuring general repairs, but do not treat a strategy prompt or a green raw run as sufficient proof of quality.

## Implementation validation

All 63 relevant tests pass: 32 harness tests, 21 iteration-tool tests, 7 scope-policy/paired-comparison tests, and 3 reporting-sensitivity tests. Source code whitespace checks pass. Archived upstream and generated artifacts retain their exact bytes, including pre-existing whitespace. All 50 goal bundles match v2, and the 11 unrelated workspace files remain unchanged and excluded from the commit. [Integrity manifest](up-to-10-integrity.json) · [Validation logs](failure-class-series-v4/)
