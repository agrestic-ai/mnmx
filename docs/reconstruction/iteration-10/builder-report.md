# Builder report

This reconstruction used only the supplied `bundle/goals` files and rubric documents. The bundle was left unchanged. No original project, history, prior reconstruction or evaluation material was inspected. The supplied goals were copied into this output's `goals/` directory so the resulting package can load and resolve its own specification.

## Delivered

A publishable, strict TypeScript ES module named `@agrestic/engine`, under MIT, with zero runtime dependencies. Modules cover goals, graph resolution and lockfile, attested inputs, measurement, Ed25519 signing and records, memory/Git stores, claims, submit/check/observe, read, series, signals, judgments and the coordinating engine. The package provides the required exports, plus documented supporting types. There is no command-line program or listener.

The Git store uses real Git commits for per-goal record chains, branch heads for workspaces, atomic `update-ref` transactions, deterministic `merge-tree` candidates, and refs for content-addressed evidence/record objects. A memory implementation models states as files and changes as patches. Evidence, workspace heads, records and completed claim releases share a CAS write. Both store implementations reject duplicate chain appends before moving refs.

## Interpretation and ambiguity decisions

- The goals specify public concepts rather than exact signatures. The package uses `new Engine({goals, store, ring, signer, clock?})`, actor objects carrying a signer/request ID/rationale, and the API shown in README. Engine methods are the intended harness entry points; standalone workflow exports receive an internal context.
- Goal IDs and claim scopes are single Git ref components. A workspace is a branch name within the repository passed to GitStore. Multi-target changes must produce one shared candidate; distinct repositories require separate engines and are not distributed transactions.
- Ownership is `op:`, `team:` or `role:`. Live goals require an explicit review; `goal.with` supplies shared defaults. Type-level defaults leave owner/review optional at the call boundary; runtime validation enforces their presence. Approval measures use `approval: string | string[]`; approval holds are `true` and are normalized internally.
- Measures identify themselves by input namespace, version and unit. Authors are responsible for version bumps when callbacks change. The engine treats callbacks as synchronous pure functions. Check failures may include a reason; missing evidence or thrown/nonfinite measurements are unknown.
- Acceptance entries are JavaScript object keys. Invalid/empty entries are refused. Duplicate literal keys are rejected by TypeScript; an already-created JavaScript object cannot reveal a duplicate key overwritten before definition. Demonstrated inputs accept an entry-ID array or an `entries`/`passing` field.
- Trust is supplied explicitly through KeyRing, including engine keys. Multiple keys may be trusted for one identity. No private-key persistence or identity discovery is invented. Record construction verifies signatures before writing. Trusted runners attest artifacts; authorized named people attest approvals.
- Evidence names `from`, exact `state`, and `payload`. Payloads for approvals are `true` or `{approved: true}`. Artifact payloads are opaque to the engine. Content hashes cover canonical JSON, including attestation signatures; callbacks/functions never enter signed records.
- Claims have numeric hour estimates and absolute expiry timestamps. Release is represented by a signed `release` record in addition to the listed record kinds, preserving an auditable release while deleting the claim ref. Authorization is checked before committing, with ref CAS protecting against a changed holder.
- Request IDs are idempotency keys per target chain. Reusing a completed ID replays its full outcome; corrected evidence uses a new request ID. Overlapping target sets are queued. Independent engine instances coordinate through CAS and bounded retries.
- Overrides name binding goal IDs, retain failed results, and return ordinary repair goals owned by the overriding operator. An expired override freezes its target for repair-serving submissions. Overrides remain open across later heads until their bypassed holds pass.
- An expectation supplies a timed review until any later observation on the goal. No expectation is inferred.
- Judges are data definitions with a model identifier and prompt. Harnesses execute them, supply a revision identity and submit scores; this engine does not invoke a model. A pinned model is an explicit nonempty identifier whose pinning is the harness's responsibility. Operators omit the judge identity when recording their independent opinion. Score scales are numeric keys.
- Series windows are numbers of landed samples. Noise is a declared band or the maximum observed same-head spread. Rejected results are excluded from trajectories; observations contribute noise. Theil–Sen pairwise median slopes and an approximate 95% rank interval yield flat/nonflat trends and forecast date ranges. Ratchets use only the full trailing smoothed window, with direction-aware noise margins. They are proposals only.
- Calibration tolerance defaults to zero and may be supplied in criteria. Agreement is scoped to goal/head/judge revision; operator pair agreement is scoped to goal/head. Signals roll up serves edges, not governing edges.
- `agrestic.lock` is explicitly generated through `writeLockfile`; constructing an engine does not silently write the caller's working directory. It contains workspace rules and a stable hash. A generated lock for all 38 supplied goals is included.
- The phase goals describe a real external pilot, branch protection and several weeks of history. They are operational objectives for a harness, not achievable demonstrations inside an isolated reconstruction. No external deployment, messaging, publishing or branch-protection modification was attempted.

## Validation

- `npm run build`: passed; writes `dist/index.js` and `dist/index.d.ts` named by package.json.
- `npm run typecheck`: passed under strict mode.
- `npm test`: passed, 105 behavioral tests, zero failures. Every non-pilot acceptance entry has a test title naming exactly that entry. A separate title validator checks names against the supplied goals.
- Negative TypeScript fixtures run as part of `npm test`: mismatched quantity/check/approval holds, check choice types, nonquantity targets and missing judge criteria must fail compilation.
- Tests include signed memory-store workflows, stale evidence, independent approvers, signature and chain tampering, claim expiry/holder races, FIFO submits, rollback, retries/replay, multi-target records, override freezes/repairs, expectation reviews, series/noise/ratchets, judge scope/snapshots, signals and real Git repositories.
- Real Git checks cover record commit refs, evidence retention, claims, untouched working trees, atomic failed CAS writes, deterministic merged candidates and genuine merge conflicts.
- The supplied goals load successfully and resolve into a lockfile. Their TypeScript source is additionally checked with `--strict --allowImportingTsExtensions`.
- `npm pack --dry-run --json`: validates the package file manifest without publishing; results are in `package-check.json`. Test output is retained in `test-results.txt`.

## Known limits

- Signature verification is incremental from the verified tip, but query projection, idempotency lookup and override detection still scan retained history. The strictest code-cost objective is not fully achieved; long histories deserve incremental per-chain projections.
- Pairwise slope fitting is quadratic in sample count. The confidence interval is the standard normal-rank approximation without specialized small-sample or tied-time corrections. No claim of statistically calibrated coverage for arbitrary correlated measurements is made.
- Runtime callback purity, honest artifact namespaces, pinned model naming and actual execution of external checks remain harness responsibilities, as the goals assign them.
- The 105 tests cover all non-pilot entry names but are not a proof of every possible interleaving or malformed input. Pilot metrics are not marked demonstrated.
- Configuration objects should be treated as immutable after construction. The harness reloads an engine to adopt newly landed goals. The package does not watch or execute goal files from candidate commits.
- Git operations are synchronous and require an available Git executable. Ref transactions preserve durable state; previews/failed writes may leave unreachable Git objects, which ordinary Git maintenance can reclaim.

## Local validation tooling

Node/npm were available at `/Users/kyle/.nvm/versions/node/v26.13.0/bin`. Package metadata was absent from the default offline cache and network access was unavailable. Generic cached tarballs for TypeScript 5.9.3, @types/node 24.19.2 and undici-types 7.24.6 were used. The default cache was copied to `.npm-cache/` inside the output because the original cache is read-only. Exclude `.npm-cache/`, `node_modules/` and regenerated `dist/` from source freezes. None are runtime dependencies.
