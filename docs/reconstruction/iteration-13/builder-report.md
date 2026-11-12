# Reconstruction report

Built independently in `/private/tmp/agrestic-replay-13-53rh3gym/candidate` using only the supplied bundle and generic Node, TypeScript and Git tooling. No other project copy, history, prior run or evaluation artifact was inspected. The bundle was not changed; its goal files were copied into the candidate for self-hosting type checks and test-title validation.

## Delivered

- `@agrestic/engine`: MIT ES module, emitted JavaScript and declarations, no runtime dependencies, CLI, network imports or listeners.
- All required public names, with `read`, `check`, `submit` also available on `Engine`.
- Explicit modules for goals, graph/resolution, evidence, measurement, records/signing, both stores, claims, submission, read, series, signals, judgments and coordination.
- Signed per-goal chains; content-addressed attested inputs; atomic CAS writes; Git record/claim/workspace/evidence refs; memory file snapshots; deterministic Git carry commits; checks and bounded fresh-snapshot retries.
- Claim lifecycle, approvals, override repair lifecycle, certification and reviews, revision-separated analytics, agreement and serves rollups.
- `agrestic.lock` generated from the supplied goals.
- 105 behavioral tests, one for each non-pilot acceptance entry, with one entry per test title; negative compile fixtures and compilation of all 38 supplied goals.

## Validation

`npm test` passes 105/105 tests. It builds the package, runs strict TypeScript checks (including supplied goals and expected-error fixtures), then exercises behavior with Node's test runner. Tests cover refusal paths and unchanged state, signatures, retained input replay, stale candidate evidence, CAS retries, claim replacement races, expiry boundaries, repair-only overrides, complete identity selection, non-degenerate forecasts, and real Git repositories.

`npm pack --dry-run --json` succeeds: 43 packaged files, including `dist/index.js` and `dist/index.d.ts`. The package has no `dependencies` or `bin`. A mechanical acceptance inventory reports 105 package entries, 105 named tests, and zero unnamed package entries. This is coverage attribution, not a claim that each entry's every possible case has been exhausted.

The supplied npm cache is read-only under this sandbox. Dependencies were installed offline from a copied cache under the replay directory. The package dry-run used that writable cache as well. No network was needed.

## Ambiguities resolved

1. **API signatures:** The goals specify names rather than call signatures. This build exposes object-based requests and an `Engine` with supplied goals, store, engine signer, trust ring, clock and retry count. Free functions take that engine as their first argument.
2. **Identity syntax and keys:** Prefixes classify identities. Only `op:` people may approve, be accountable for agents, or break glass. A ring may bind multiple session keys to one identity. The engine verifies generated actor and engine signatures before writing.
3. **Goal defaults and lifecycle:** State defaults to `active`; live states require a review. `goal.with` defaults base fields and allows per-goal replacement with any valid value, including an event review replacing a timed default.
4. **Acceptance representation:** Entries are a keyed object. TypeScript rejects duplicate literal properties; JavaScript has already discarded duplicate object keys before a runtime function receives them, so that source-level condition cannot be detected after evaluation. Invalid entry names and empty values are refused at runtime.
5. **Measure identity:** Source, version, unit and function definition determine identity. Callback closure changes require an author-supplied version bump. Pure callbacks are a harness contract, not a sandboxed execution facility. Approval payloads are `true` or `{approved: true}`. Demonstration payloads are `{passed: string[]}`.
6. **Workspace and multi-goal changes:** A multi-target change names goals sharing one workspace branch and candidate. Different workspace branches in one request are refused rather than inventing a cross-repository transaction protocol.
7. **Claims:** Estimate is hours; expiry is an explicit timestamp. Scope is one Git ref component. Progress is retained in signed checkpoint records; release uses a checkpoint record with a release marker because the required record-kind list has no release kind.
8. **Git state:** A Git change is a commit ID; a memory change is a file patch or prepared snapshot. Memory patch `null` deletes a file. Candidate Git commit metadata is fixed, making a carried candidate a pure function of head, base and change. Failed ref transactions can leave unreachable prepared objects; authoritative refs remain unchanged.
9. **Overrides:** Exact failed binding goal IDs are required, including unknown verdicts. A repair goal is returned as an ordinary owner-assigned goal without inventing another mechanical measure. Only the harness adopts it. Repair goal serves references are valid immediately for the affected target.
10. **Time and review:** Clocks are injectable. Expiry is inclusive. Authorization happens before the store write, so a write already authorized may finish after expiry. An expectation persists as the effective review until an observation follows it.
11. **Noise and trends:** Repeated-head spread or a declared nonnegative band supplies noise. Smoothing uses a trailing count window. The robust trend is the median pairwise weekly slope with a Sen rank interval using a normal approximation to Kendall-score variance; ties are handled conservatively by omitting variance reduction. Forecasts require distinct finite endpoints. Minimum holds use value minus noise; maximum holds use value plus noise, respecting improvement direction.
12. **Series selection:** Omitted identity fields resolve to the goal's current full mechanical identity. A historical request without a unique identity is refused. Judge revision must be current or explicit when several exist. Operator records do not contribute to judge trajectories.
13. **Judges:** The harness executes the pinned model; this package never contacts a model service. Harness-provided revisions are required for runner/agent judgments; when a definition supplies a revision it must match. Operator judgments may independently score or reference a prior judgment of the same goal and subject.
14. **Operational phases:** `phase.observe` through `phase.judge` describe deployment and multi-week evidence from an external pilot. They are retained and typechecked, not simulated or claimed completed. No branch on the inaccessible original repository was changed.

## Known limitations

- History signatures verify only new extensions, but read views, request replay, override discovery and several feedback projections still scan retained history. The strict aspiration that every common operation scale only with changed work is not fully met. Analytics intentionally inspect their selected historical sample.
- The FIFO serializes all submits for one engine, including independent goals. Independent engine instances still coordinate through store CAS and fresh evaluation. This is correct but less concurrent than per-goal scheduling.
- Robust intervals use the stated approximation rather than an exact small-sample distribution; smoothing introduces dependence and the forecasts should be treated as diagnostic ranges.
- Runtime JavaScript cannot recover duplicate object-literal acceptance keys or enforce TypeScript's erased choice type. Runtime validation still enforces measure-kind/facet consistency.
- Trust is harness-owned. Public store writes deliberately have no key ring; the engine enforces cryptographic authorization, and reads reject chains that do not verify. Direct low-level store callers are responsible for supplying signed records.
- Source decomposition is complete, but the submission module remains the largest and combines preparation, override decisions and observation orchestration. More decomposition could improve the subjective code-story judgments.
- No external CI pilot, human judge evaluation, publishing, or deployment was fabricated. The result is a reviewable local package and test suite.
