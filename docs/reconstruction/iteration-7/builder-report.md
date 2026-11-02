# Builder report — frozen reconstruction

## Evidence boundary

Reconstructed solely from every TypeScript file under the supplied `goals/` and every resource under `goals/judges/`. No other copy of Agrestic, source repository, sibling builder, prior evaluation, history, or prior run was inspected. All supplied goals and judge resources were left untouched. Only generic Node/npm, TypeScript, Node type declarations, Prettier, Node built-ins and Git were used. Development dependencies were installed in this workspace; there are no runtime package dependencies.

## Result

The package is `@agrestic/engine`, MIT licensed, ESM, with generated declarations and output in `dist`. The entry point presents the requested concepts in a reading order. Modules implement goals, graph/resolution, inputs, measurement, records, stores, claims, submit/check/observe, read, series, signals, judges/calibration and the coordinating Engine. There is no CLI, server, scheduler or internal agent runner.

Features include mechanical hold resolution and provenance refusal, designated-person approvals, independently attested candidate-bound evidence, short-lived identity-bound signatures, trusted-person accountability, per-goal chains, Git and memory transactions, claims with locked authorization, stale-base merges, recorded rejections, idempotency, multi-target outcome records, conflict retry, person-only overrides and repair freeze, unchanged-head observation, certification, review queries, judgment rubric snapshots, self-scoring checks, judge-revision selection, series and feedback views.

## Validation performed

- `npm run typecheck`: passed under strict TypeScript, including all supplied goals and judge TypeScript resources.
- `npm test`: passed **48 / 48** tests, with no skipped tests. The command builds first.
- `npm run build`: passed; ES modules and declarations produced.
- Tests include separate serves/governs cycles, judgment-backed numeric holds, known-source relabeling, designated approval signers, accountability refusals, tampered/reordered/missing/duplicated chains, exact failed-hold overrides, expired repair freeze and second-bypass refusal, claim ownership/expiry/authorization timing, stale evidence after merged candidates, genuine conflicts, internal fresh-snapshot retries and bounded exhaustion.
- Memory and real bare Git repositories both exercise invalid same-chain batch rollback, valid sequential batch appends, competing writers, failed locked authorization, and changed claim tokens. Real Git engine land and merge-tree behavior are also exercised.
- Multi-goal records, certification, idempotency and all-target rollback are exercised. Numeric series ignore unrelated judgments; workspace-less judgment series are revision-isolated, including identical complete analysis before and after another revision is added. Historical rubric snapshots and separate judge/operator versus operator/operator calibration are checked.
- `npm pack --json --cache .npm-cache`: passed. Package has 31 files, 20,952 compressed bytes and 78,360 unpacked bytes in this run. `package-validation.json` records the full package manifest.
- Installed the tarball in `.consumer`, verified the packed ESM API, and strict-typechecked a standalone consumer against the installed declarations. Both passed.
- Initial offline installation lacked cached Node type declarations, so generic dev dependencies were installed through approved registry access. An initial pack attempt hit the default cache's sandbox permissions; rerunning with the workspace-local cache passed. No host cache permissions were changed.

## Assumptions and ambiguities resolved

1. **API shapes are unspecified.** Exported typed primitives plus an `Engine` provide the harness surface; `read`, `check` and `submit` are methods and context-based free functions. Claims, checkpoints, releases, observations and judgments are separate signed operations.
2. **Owner and identity formats are unspecified.** IDs are opaque strings; trusted identity kinds and public keys come from a harness-owned `Trust` registry. Goal owners themselves are labels; agent accountability additionally requires a verified person entry.
3. **Signing protocol is unspecified.** Used Ed25519, content hashes, short-lived key registrations, actor signatures and an engine co-signature over the actor-signed body. The harness supplies private credentials to the local API and preserves historical public-key registrations.
4. **Measure identity says definition/version/unit without defining a separate definition ID.** Used `from`, `version`, and `unit`; authors must bump version when callbacks change. Arbitrary callback payload meaning is not inferred.
5. **Approval syntax is unspecified.** Measures use `source: 'approval'` and `approvers`. Evidence is checked against verified signer identity; payload names have no authority.
6. **Known judgment-source provenance needs a trust boundary.** Reserved namespaces and explicit judgment source metadata are refused as holds; the harness may register additional known source IDs through `judgmentSources`.
7. **Goal-file loading and policy-change approval are unspecified.** The harness provides the complete in-force set. `setGoals` queues installation for later work; current submissions use the earlier set. `loosened` exposes mechanical policy diffs; the harness applies owner authorization before installation.
8. **Lockfile ownership is unspecified.** `lockfile` returns deterministic serialization for `agrestic.lock`; this headless package does not silently write files outside its Store transactions.
9. **Workspace shape and multi-workspace atomic landing are unspecified.** Memory stores map workspace names to file states; Git stores map them to branches. Multi-target submits require one shared workspace and candidate. Multiple independent workspace heads in a single engine submit are not implemented, although store batches can move multiple heads atomically.
10. **Claim scope and checkpoint data are unspecified.** Scope is an opaque ref-safe string, estimates are hours, expected observations are text, and checkpoint progress is caller data. Claim records carry their acquisition request ID to distinguish replacement. Release is a checkpoint record with a structured release marker.
11. **Time and expiry behavior need a clock.** Engine clocks are injectable. Claim authorization happens under store serialization or after Git transaction preparation. Commit completion may cross expiry once authorization succeeded.
12. **Overrides need persistent repair identity.** A deterministic repair ID is derived from request and targets. Override and land are separately signed records in the same batch; repair goals are returned for adoption. No internal autonomous goal-file edits occur.
13. **Expected-outcome observation correlation is unspecified.** An observation after a land counts as follow-up for that goal's pending expectation. No expectation is invented when absent. The API does not yet require an explicit expectation ID in the observation.
14. **Judgment execution is external.** The harness supplies score, rationale, exact subject identifier, judge ID and definition revision. The engine stores the current statement/rubric snapshot and enforces actor independence. It does not invoke models or independently verify that a supplied score was computed by the pinned model.
15. **Series mathematics and calibration metric are unspecified.** Used median smoothing, repeated-state value spread as noise, Theil–Sen pairwise slope median, empirical slope quantiles as uncertainty, and normalized absolute score agreement. Revisions never pool in selected analyses; calibration also separates goal, head and rubric snapshot. Ratchets are proposals only, and degenerate single-date forecasts are suppressed.
16. **Request retry semantics are unspecified beyond idempotency.** IDs are treated as unique across the engine's current goal set. A repeated ID returns its recorded outcome; caller request payload equality is not separately stored or enforced. Harnesses must keep request IDs globally unique and preserve historical goal visibility for retries.
17. **Record-store trust boundaries are unspecified.** Stores enforce chain linkage/CAS and atomic ref changes. The engine constructs and signs records; direct Store clients are trusted harness code. `verifyChain` is the audit cryptographic verifier. Detecting truncation of the tail additionally requires comparison to the trusted ref tip.
18. **Git object format is unspecified.** The implementation targets ordinary SHA-1 Git repositories and safe branch/ref names. It uses a forty-zero absent-ref token; SHA-256 Git repositories are not supported in this reconstruction.

## Candid limits and risks

- The trend interval is an empirical descriptive range, not a formally calibrated confidence interval. Statistical calibration and noisy small-sample inference remain incomplete relative to the strongest reading of the series goal.
- Multi-goal engine submits are limited to one workspace. Supporting cross-workspace candidates and evidence requires a richer request/attestation shape.
- Goal-owner loosening authorization, identity provisioning, truthful source classifications, pure measure callbacks and judge execution remain explicit trusted harness responsibilities. The package supplies diff/validation mechanisms but does not authenticate goal-file edits itself.
- The full original project architecture and public API were unknowable from the supplied goals. This implementation chose a compact typed surface; compatibility with an unseen previous API is not claimed.
- `submit.ts` is the largest module, containing the shared transactional write path and related operations. It is cohesive but could benefit from further internal decomposition if the API grows. Exported low-level primitives exist for harness integration even where the Engine provides the normal entry point.
- Tests cover the listed required boundaries and real Git atomic transactions, but not process-kill recovery, massive histories, adversarial filesystem permissions, or statistically calibrated forecast accuracy. Chain/history scans and pairwise trend fitting favor clarity over large-history throughput.
- Store writes may leave unreachable Git objects after a rejected transaction; refs, claims, chains and workspace heads remain unchanged. Normal Git garbage collection can reclaim those immutable objects.
- Input signatures validate against their recorded attestation time and trusted key registration; key issuance/revocation history is delegated to the harness. The engine does not operate a certificate authority.

Implementation is frozen for independent evaluation after the validations above. No supplied goal was edited to fit the reconstruction.
