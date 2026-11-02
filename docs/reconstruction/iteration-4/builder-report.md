# Independent reconstruction 4

Built using only the supplied goals and judge rubrics in this directory. No original source, history, prior reconstruction or sibling evaluation was inspected. The supplied goals remain unchanged.

## Choices

The public package is `@agrestic/engine`, ESM, MIT licensed, with declarations in dist and zero runtime dependencies. Concept modules follow the supplied rubric order. Engine owns coordination; submit owns queueing and eligibility; read owns certification; stores own persistence. Generic TypeScript and Node typings are development dependencies.

Goals are plain typed definitions. Mechanical callbacks are executed by the harness-owned process; measure identity is source/version/unit. Reserved judgment namespaces and explicit judgment classification cannot gate. Approval policies name actual trusted signer IDs. Agent accountability resolves through trusted identity metadata.

Memory states are file maps and changes are patches. Git workspaces are branch refs and changes are commits; merge-tree carries old-base changes forward. Per-goal ledger refs contain signed JSON records in commits. Git update-ref transactions prepare first, then run final authorization while holding ref locks, then commit. Memory transactions validate a staged copy and authorize immediately before assignment. Git intentionally refuses repeated writes to one ref in a batch; memory accepts correctly chained appends. Both reject invalid batches atomically.

Signing uses Ed25519 identities with explicit expiry. The harness supplies trusted public keys and verified identity kinds. Signed JSON excludes executable callbacks. Historical signature verification checks key validity at record time. Claim tokens protect against replacement; expiry is checked at the protected authorization point.

Submit retries compare-and-swap conflicts four times and recomputes candidate evidence. Multiple targets must share one workspace; all target records and named claim releases join the head move in one transaction. Break-glass returns a repair goal for the harness to adopt; it does not mutate source goal definitions. `lockfile` returns content for the harness to save as agrestic.lock.

## Validation

- `npm test`: 32 passing behavioral tests, including real bare Git repositories.
- `npm run typecheck`: strict checks include all supplied goals and judge definition.
- `npm run build`: JavaScript and declarations emitted to dist.
- Package manifest exposes typed ESM, includes MIT license and declares no runtime dependencies.
- `npm pack --dry-run --cache .npm-cache` and package self-import check performed before freeze.

Tests exercise refusals and unchanged state, cycles by relation, tightening/delegation, judgment-backed holds, designated approvals, trusted accountability, expired/replaced claims, authorization-time expiry, expired overrides and re-bypass prevention, replay idempotence, multi-goal certification, stale evidence on retry, stale certification repair, series of workspace-less judged goals, and store transaction integrity.

## Ambiguities and limitations

- The spec did not prescribe API signatures; this implementation uses Engine configuration and typed request objects. Low-level store writes are trusted integration primitives; they enforce CAS and chain continuity but do not independently authenticate ledger signatures. Use Engine for application writes and verifyChain for auditing.
- Identity issuance, truthful source classification, judge execution, score calibration policy, goal-file loading and lockfile persistence remain harness responsibilities. No remote trust authority or revocation infrastructure is included.
- Trends use median pairwise slopes with the observed slope envelope as a conservative uncertainty range, not a statistically calibrated confidence interval. Ratchets are proposals only. Signals are compact approximations: sizing matches the first later goal land rather than exact claim-token completion; calibration currently exposes a mean absolute disagreement and does not fully separate judge/operator from operator/operator populations; outcome observations are matched at goal/time level.
- Public series accepts a measure key, but judgment history is returned alongside mechanical points rather than a separate judge/version-indexed view. Mixed series should be selected by a harness before analysis. Trajectory direction defaults upward; callers of trajectory/ratchet may explicitly select downward improvement.
- Auxiliary claim/checkpoint/observe/judgment methods share the signed queue but do not internally retry store conflicts as submit does. Concurrent changes in another process during judgment authorization are not protected by locks on all possible serving goal chains.
- setGoals is a synchronous harness operation, not a source-file parser or transaction. The harness should replace definitions between operations. Loosening detection is exported, but changing goal definitions through setGoals does not itself enforce the imposing owner's authorization.
- Definition validation and rich result presentation are intentionally small. Read places hold first, but no visual UI is supplied. Direct future-timestamped attestations and mutable caller-owned goal definitions require harness discipline.

Frozen after the checks above; no further source changes are planned for this reconstruction.
