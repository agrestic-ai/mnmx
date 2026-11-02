# Reconstruction 6

This implementation was independently derived solely from the supplied goals and judge rubrics. Those files were read in full and left unchanged. No prior implementation, other reconstruction, evaluation outputs, repository history or external Agrestic documentation was inspected.

## Design choices

The public entry point follows the concepts named in the specification. Goal definitions remain executable TypeScript. Graph validation treats serves and governance independently; inherited mechanical bounds resolve into hashed locks. Evidence and records use canonical JSON, SHA-256 and Ed25519. Registered identities are the trusted boundary; opaque source classifications and named approvers are explicit.

A Store transaction performs all comparisons before mutation. The memory store serializes transactions; Git prepares a multi-ref update transaction, invokes time-sensitive authorization only after Git holds the locks, then commits. Goal records have individual Git refs and commit chains. Claims retain independent refs. A Git preview can create unreachable objects but never changes refs. Git candidate commits use fixed metadata timestamps to make repeated construction deterministic; meaningful event times are signed record fields.

One coordinating write service queues mutations, re-evaluates after CAS conflicts, and produces per-target certificates. The engine is a facade over graph, store, submit, read, series, signals and judgments. Claim/checkpoint/observe/judgment are explicit harness calls sharing the same signed append mechanism. Override repair goals are returned for adoption, never silently added to the goal files.

## Ambiguities and limits

- The specification supplies behavioral requirements rather than exact API signatures. This implementation uses the explicit request shapes described in the README and exported declarations. Multi-goal submits currently require one shared workspace; a distributed cross-repository transaction is unsupported.
- `lockfile` supplies the canonical content of `agrestic.lock`; the harness is responsible for writing it into its goal repository. `loosenings` detects relaxed policy, but policy-file approval and authentication of the imposing owner's acceptance are harness responsibilities. `setGoals` is a trusted operation and does not itself enforce owner approval.
- For combined min/max bounds, resolution attributes the combined rule to the latest tightening goal; it does not retain separate per-endpoint ownership. Independent governing branches are merged in deterministic traversal order, so a looser sibling declaration can be rejected conservatively even if their intersection would be satisfiable.
- Series use a robust median pairwise slope and an empirical spread interval. This is a conservative descriptive interval, not a formally calibrated statistical confidence guarantee. Forecasts are two-endpoint ranges; degenerate single-date ranges are withheld. Ratchets are returned as proposals; acceptance and corresponding goal-file edits remain the harness's work.
- Calibration reports separately scoped pair counts and mean absolute score differences, not a normalized agreement coefficient. Signals provide the principal requested feedback but do not separately calculate override age or dedicated accepted-ratchet records.
- Git persistence assumes ordinary SHA-1 object IDs for absent-ref sentinels. A SHA-256 Git repository is not covered. A trusted store holds canonical signed records; append validation enforces chain continuity but signature validation is an explicit `verifyChain` operation rather than a store policy.
- Identity renewal/history is supplied by the harness; this implementation does not operate a certificate authority. Evidence provenance depends on truthful trusted-runner classification, as required by the goals. Signing callbacks and goal measures execute in-process and are trusted, not sandboxed.

## Validation

Validation results are recorded below after the final checks. Tests exercise successful behavior, denied actions and unchanged state on failure, with real temporary bare Git repositories. The build emits typed ESM to dist and has zero runtime dependencies.

Final validation completed:

- `npm run typecheck`: passed, strict configuration including all supplied goal and judge TypeScript files.
- `npm test`: 37 tests passed, 0 failed. Real Git integration exercised transaction competition, invalid same-chain batches, merge conflicts, per-target records and authorization rollback.
- `npm run build`: passed; emitted JavaScript and declarations for every public module.
- `npm pack`: succeeded, 33 files; package contains only dist, README, LICENSE and manifest, and declares no runtime dependencies.
- Installed the packed tarball into the isolated `consumer/` fixture offline; actual ESM imports and a strict TypeScript consumer compilation both passed.

The reconstruction is now frozen for independent evaluation. No further implementation changes are planned.
