# Builder report

## Isolation and inputs

Built exclusively from all supplied files in `/private/tmp/agrestic-replay-11-gks2i9h7/bundle/goals`. The bundle was read and left unchanged. No other project source, history, previous candidate, or evaluation material was inspected. The supplied goals were copied into this candidate for compilation, lock generation, and acceptance-tag validation. No agents were spawned.

Generic tools were Node.js 26.13.0, npm, Git, TypeScript 5.9.3, @types/node 24.19.2, and undici-types 7.24.6. npm registry metadata was unavailable offline; exact cached tarballs were installed from a temporary copy of the generic npm cache. All dependencies are development-only.

## Implemented project

The package is `@agrestic/engine`, ES module, MIT licensed, with strict TypeScript declarations and a public index. Modules follow the supplied conceptual ordering: goals; graph/resolution/lockfile; signing and inputs; measurement; records; stores; claims; submit/observe; read; series; signals; judges; engine. It has no runtime dependency, network listener, or packaged CLI.

The engine implements typed facets and runtime refusals; transitive governing obligations; exact-candidate attestations; Ed25519 actor and engine signatures; verified chains; memory and real Git transactions; claims/checkpoints/releases; preview, idempotent submission and concurrent retry; multi-target outcomes; override repairs; certification/reviews; judgment snapshots and agreement; quantity/judge series, robust trends and conservative forecasts; and feedback rollup.

The repository includes the supplied goal set and generated `agrestic.lock`. External pilot adoption and multiweek operating evidence in phase goals are not fabricated.

## Assumptions and ambiguities resolved

1. No prescribed constructor/request schema was supplied. The public API is documented in README; the `Engine` exposes methods while concept functions also accept its shared context. A signer object accompanies each actor request.
2. Identity roles are represented by prefixes (`op:`, `agent:`, `runner:`, `engine:`). The trust ring binds identities to keys. Owners additionally allow `team:` and `role:`. Keys can be added for session rotation.
3. A multi-target submit represents one commit/patch and therefore requires all named workspace goals to share a branch. It rejects requests across unrelated branches rather than inventing cross-repository merge semantics.
4. Memory states are immutable file maps and changes are patches with `null` deletions. Git states and changes are commits. Candidate objects may be materialized during preview; preview moves no refs and appends no records.
5. Every submit has a caller-provided request id. Idempotence searches the named targets' chains; a partially present multi-target request is treated as corrupted/inconsistent history. A changed request body with the same id returns the already recorded result.
6. Same-measure identity uses source, version, unit and kind, with author-controlled versions. Pure function source text is not treated as a stable semantic identifier. Loaded goal definitions are copied into the engine, so mutable harness objects cannot weaken the in-force policy.
7. Open choices permit a descendant to replace the inherited choice. Open numeric bounds permit a looser declaration without a resolution error, but the merged obligation remains the stricter inherited threshold, consistent with the stated tightening law. If openness was intended to erase numeric obligations, that policy differs from this interpretation.
8. Goal acceptance entries use a keyed object. Duplicate keys are rejected by TypeScript literals, but JavaScript has already discarded duplicate keys by the time runtime receives an object. Runtime validates every surviving key and text.
9. Demonstrated evidence is `{ entries: string[] }` (also accepts `demonstrated` as the array key), named `artifact:demonstrated:<goal>`. The missing own entries are counted; unrelated entries do not satisfy the goal.
10. Repair goals are returned as adoptable ordinary active goals owned by the overriding person. Their ids are deterministically derived from target and request id. The temporary repair id is recognized before harness adoption.
11. Claim authorization time is captured during evaluation; CAS guards its token in the final write. An authorized land may commit after expiry. Expiry is inclusive. A released/reacquired claim cannot be completed by stale evaluation.
12. Judgments permit operator scores without a judge identity, and require id/revision for runner/agent evaluations. When the judge definition supplies a revision it must match. Scores are numeric keys on the goal scale.
13. Series use rolling medians, pairwise slopes, approximate 95% Sen-slope rank intervals, and exact-state repeated-value spreads for noise. Forecasts require two distinct valid dates. The maximum-bound ratchet adds noise to the smoothed value (the directionally symmetric counterpart of subtracting noise for a minimum bound).
14. Scheduling is passive: `reviews()` and signals expose due state. There is no background scheduler, external CI runner, model execution, or hosted service.
15. Git truth means refs determine reachable authoritative state. Failed transactions can leave unreachable content-addressed Git objects, which do not change any chain, input ref, claim or workspace head.

## Validation

- `npm run typecheck`: passes strict implementation checks, public facet positive/negative compile fixtures, and every supplied goal definition.
- `npm test`: passes all 49 behavioral tests. Every test title names one existing acceptance entry. Coverage includes stale/self-attested inputs; named approver policy; graph conflicts; idempotent rejections; multi-target records; concurrent head retry; concurrent claim retaking; expiration/release; chain tampering; certification refresh; break-glass/repair behavior; score isolation; conservative series; and actual Git branch/ref writes without a working-tree update.
- `npm run build`: writes `dist/index.js` and `dist/index.d.ts` and supporting module outputs.
- `npm pack --dry-run --json`: confirms the package includes both entry point and declarations.
- All supplied goals compile against the reconstructed package and resolve into the committed-on-disk lockfile.

## Known limitations and remaining acceptance gaps

This is a functional reconstruction, not a claim that every supplied hold is already demonstrated. Forty-nine distinct acceptance entries have behavioral tests; several requirements are implemented but lack their own dedicated test. No external pilot phase acceptance is demonstrated.

The engine verifies signatures only for newly added records, but still fetches and compares full chain contents on reads, and idempotency, Git append preparation, overrides, and feedback rescan history. This does not fully meet the specified incremental-cost requirement. Stores do not cryptographically authenticate direct low-level writes; the engine verifies authoritative chains before use, and signing happens on its normal write path.

Inputs are JSON-like data; there is no rich binary payload codec. Quantities/check callbacks are synchronous pure functions. The harness must run asynchronous tools separately and attest results. No arbitrary network/runtime tool execution is performed.

Trend intervals are a conservative approximation without tie correction or formal bootstrap calibration. These limitations are visible in source and are not disguised by synthetic evidence.
