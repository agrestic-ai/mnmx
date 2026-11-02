# Reconstruction 5 — frozen

This implementation was independently reconstructed only from all files in `goals/`, including all four judge rubrics, the judge evaluation prompt and its TypeScript definition. No original implementation, other reconstruction, evaluation, or prior project document was consulted. Supplied goal resources were not edited. `goals.sha256` records their final bytes.

## Interpretation and implementation

The package is a headless ES module named `@agrestic/engine`, built to `dist` with declarations, MIT licensed and without runtime npm dependencies. Fourteen source modules correspond to the supplied concepts, with both stores together in `stores.ts`. The public Engine coordinates the modules and owns no scheduler, agent runtime, CLI or server.

Goals are typed declarations; each active goal needs a review. Separate graph relations reject their own cycles. Resolution supports fixed and open thresholds/choices, transitive governance, versioned measures, deterministic lock serialization and a loosening diff. Source classifications at the trusted harness boundary and reserved judgment namespaces prevent judgment-backed holds. Evidence signs content and candidate identity; approval policies require actual designated verified people. Agent accountability is checked against the trusted identity map.

Memory transactions serialize with a promise queue and publish copied state only after all comparisons and authorization succeed. Git transactions use `update-ref --stdin` start/prepare/commit, preserving Git's ref locks during final authorization. Record chains, workspace refs, and named claims are one transaction. Git record objects are commits on `refs/records/<goal>`; claim refs are content-bearing commits. Merge candidates use `merge-tree` with an explicit merge base and deterministic merge commit timestamps. Unreferenced objects may be created by a preview or failed transaction; authoritative refs remain unchanged.

Submissions evaluate current candidate evidence, retry fresh snapshots on CAS conflict, create separate signed records for every target, and return retryable conflict on exhaustion. Claims checkpoint privately and are removed on a successful scoped land. Both stores test expiry after serialization/prepare. Override records retain failed measures and return an owned repair goal; expired overrides require a fully passing repair. Observations can refresh stale certification without changes. Judge records preserve statement, criteria and definition revision, and calibration separates subject, goal and rubric histories.

## Assumptions and ambiguities

- Multi-target changes span goals sharing one workspace. Cross-repository atomic commits are not defined by this API.
- A harness owns the trusted identity registry, truthful source classifications, immutable judge definition revisions, signing-key distribution and historical public-key retention. Identity helpers are local cryptographic utilities, not a certificate authority.
- `lockfile` returns the content to persist as `agrestic.lock`; the harness includes that artifact in its goal-file commit. The engine does not write arbitrary files into a repository.
- The harness supplies the goal set in force and calls `setGoals` after adoption. Measures must be pure and version changes are the author's responsibility; JavaScript purity cannot be enforced.
- `agent` is the reusable judge-definition constructor required by the supplied goal resources; actual judgment execution remains outside the engine.
- Store APIs are low-level trusted interfaces. The signed engine path verifies actor authority; direct store callers are responsible for supplying authentic record objects, while the stores enforce chain links and transaction comparisons.

## Known gaps and limits

- Policy-file mutation is not parsed from patches or commits. The engine exposes resolved-rule loosening detection but does not itself prove that a goal-file loosening was approved by the imposing owner. This and persisting `agrestic.lock` require a harness integration.
- The series implementation uses median smoothing, a Theil–Sen point slope and empirical pairwise-slope quantiles as its interval. Those quantiles are a useful uncertainty range, not a formally calibrated statistical confidence interval. Noise is the observed full spread on a repeated head. Missing repeat samples imply zero observed noise. Forecasts are intervals, but equal endpoint slopes may produce equal date endpoints. No automatic actions occur.
- Series with neither a measure nor judge selector may combine quantities; callers should select one identity. Judge revision filtering is optional, so callers asking across revisions explicitly accept an aggregate history. Distinct criteria histories are retained in records and separated in calibration.
- Claims/checkpoints/observations/judgments are queued and atomic, but only landing submit has bounded automatic contention retries. Other write methods expose store conflicts to the harness for retry.
- Request idempotency is scoped to target chains. It returns prior signed records, results and any repair goal, but reconstructs some preview metadata from the current graph; it is not a byte-identical serialization of the first Preview. Request-ID reuse with a different payload is treated as a retry rather than a separate mutation.
- `setGoals` is a trusted synchronous harness operation. Callers should not replace policy while a queued operation is in flight. Override eligibility is checked during preview; only actor and claim authority are rechecked at the final serialized authorization point.
- Lifecycle changes and event/evidence review fulfillment are expressed by adopted goal declarations; the package exposes timed review queries and outcome follow-ups but does not infer external event completion.
- Public record/identity types expose low-level structures for harness integration. External durable key-certificate formats, explicit record migrations and large-history indexing are left to the harness.
- The compact implementation favors direct readable concepts over fully polished prose and formatting. The code is complete enough to exercise the reconstructed contract, but no claim is made that all supplied quality aspirations are perfectly met.

## Validation completed

- `npm run typecheck`: PASS. Strict TypeScript includes all supplied `goals/**/*.ts` unchanged.
- `npm test`: PASS, 48 tests, zero failures. Includes real bare Git repositories, atomic rollback, competing writes, valid and invalid same-chain batches, post-lock claim expiry, multi-target records and rollback, stale candidate evidence after internal retry, graph cycles, provenance refusals, operator/runner calibration isolation and historical rubric retention.
- `npm run build` (via test): PASS, emitted JavaScript and `.d.ts` files under `dist`.
- `npm pack --json`: PASS, generated `agrestic-engine-0.1.0.tgz`; manifest saved in `validation-pack.json`.
- Installed that tarball into the isolated `.consumer` directory, then typechecked `.consumer/smoke.ts` strictly against the installed package and executed it using Node. PASS: typed imports, submit, certified read, resolution and series.
- Runtime dependency count: zero. Development dependencies are TypeScript and Node type declarations only.

The first full test run caught and corrected a Git batch old-tip bug: a null original ref was incorrectly replaced by an intermediate commit when forming the final CAS. The final tests explicitly preserve this regression case.

Frozen after the above checks. No further implementation work is planned in this reconstruction.
