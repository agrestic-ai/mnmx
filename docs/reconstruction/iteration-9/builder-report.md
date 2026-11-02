# Builder 9 report

Reconstructed independently from every file under the supplied `goals/` tree,
including all five judge Markdown resources and the reviewer definition. No
other project copy, prior run, evaluation, or conversation was inspected.
The supplied tree was preserved byte for byte and checked against an initial
SHA-256 manifest.

## Implemented scope

Typed ESM package `@agrestic/engine`, declarations in `dist`, MIT license, no
runtime dependencies. Modules follow the supplied conceptual reading order:
goal, graph, inputs, measurement, records, stores, claims, submit, read, series,
signals, judges, engine. The public API includes all required names, directly
or as Engine methods, plus harness-facing signing, attestation and stores.

The implementation has mechanical-only gating, trusted designated approvals,
verified agent accountability, signed per-goal chains, atomic memory/Git CAS
transactions, prepared-ref claim authorization, queued merge/recheck retries,
per-target idempotent outcomes, repair-only expired overrides, read and observe
certification, short-lived Ed25519 identities, goal-scoped judgment snapshots,
revision-isolated series and calibration, robust median slopes, noise bands,
range forecasts and mechanical-only ratchet proposals.

## Assumptions and resolutions

- API argument shapes are not specified by the goals. A typed Context/Engine
  API holds the goal set, trusted identities, source classifications and clock.
  Inputs and records use canonical JSON, SHA-256 and Ed25519.
- Owners are string identity references. Agent accountable identities must
  resolve through the trusted map to a person. Team decision processes are a
  harness trust/authoring concern rather than inferred from owner text.
- Mechanical measure identity uses source, version and unit. Lock hashing also
  includes callback source text, making unversioned callback changes visible.
  Authors still must version definitions as required by the goals.
- `judgmentSources` is the harness's authoritative classification registry;
  reserved namespaces are always judgments. Attestation classification also
  prevents evidence mislabeled by a callback from passing a gate.
- Git workspace heads and changes are existing commits. Memory state ids hash
  file maps. Store internals may create unreachable Git objects before a CAS;
  only ref movement constitutes mutation of authoritative state.
- Git update-ref's prepare protocol holds every affected ref lock while the
  synchronous authorization callback checks claim authority and expiry. Commit
  may complete after expiry, as expressly permitted.
- A request id is scoped to its per-goal ledger. Submissions return all target
  outcomes on retry. Harnesses should use globally unique ids and preserve the
  request body for retries.
- Open bounds delegate replacement of the inherited bound. Fixed conflicting
  choices and explicit looser numerical thresholds fail resolution.
- Judge execution is external. Non-operator judgment output must be signed by
  the named trusted runner; operator judgments require a verified person.
- Series queries require an explicit measure or exact judge id/commit. Broad
  history stays available through audit instead of silently pooling revisions.
- Trend intervals are empirical 10th/90th percentiles of pairwise slopes, not
  probabilistically calibrated statistical confidence intervals. Fewer than
  three slopes yields an unbounded interval and no forecast.
- The harness persists resolved locks as `agrestic.lock`, adopts returned repair
  goals and refreshes the in-force goal set after landing goal-file changes.

## Validations

- `npm run typecheck`: passes strict TypeScript including every supplied goal.
- `npm test`: 30 passing behavior tests, including three transaction conformance
  cases against both stores and an actual bare Git engine land.
- Tests cover unknown/tampered/self evidence, designated approvers, reserved
  and known judgment sources, agent accountability refusals, independent
  graph cycles, monotonic bounds, chain tamper/reorder/duplication detection,
  multi-target retry, stale candidate evidence, transaction-time claim expiry,
  expired claim reacquisition, override repair freeze and second bypass refusal,
  stale certification, concurrent-head internal retry, atomic rollback,
  competing writes, self-scoring, historical criteria snapshots, revision
  isolation, mechanical selection, judgment ratchet exclusion and calibration.
- Build emits ESM plus declarations. Package dry-run, tarball generation and clean packed-package
  installation/import validation all passed. The tarball contains 31 files
  (ESM, declarations, README, license and package metadata), 16.3 kB packed.
  Initial pack attempts hit the default cache permission boundary; retrying
  with the task-owned npm cache succeeded.

## Candid limitations

This reconstruction implements a substantial engine but is not a claim of
complete parity with every sentence of the goals. Remaining boundaries:

- Graph resolution uses one accumulated rule per measure. It conservatively
  rejects a looser sibling rule, even when those siblings are independent
  governing branches. It does not retain separate provenance for upper and
  lower bounds imposed by different owners.
- Only held mechanical measures are automatically sampled during submits;
  target-only quantity collection needs explicit future extension. There is
  no automated policy-file diff/owner authorization transaction: `loosening`
  exposes that decision to the harness, which controls goal-file loading.
- Auxiliary writes are queued but do not yet have submit's bounded CAS retry
  loop. Claim, checkpoint, observe and judgment retries recognize existing
  records; release is a CAS operation without a separate release record kind.
- Calibration uses absolute score differences, not normalized scale agreement.
  Forecast uncertainty is conservative empirical spread, not a full formal
  statistical confidence model. Noise groups quantities by exact state.
- Check constructs candidate objects in the store's object cache; it writes no
  records or refs. Memory caches and unreachable Git objects are not collected.
- The current context exposes mutable goals and identity maps for harness use;
  harnesses must not mutate policy/trust during an in-flight transaction.
- Tests exercise real Git landing and transaction atomicity, but not every Git
  merge-tree conflict shape or operating-system crash/recovery scenario.
- Some dense module formatting and dynamic record payloads remain; this is a
  compact reconstruction rather than a claim of perfect narrative rubric score.

No additional agents were spawned. Development dependencies were installed
from the registry after an offline cache miss, with approved escalation.
