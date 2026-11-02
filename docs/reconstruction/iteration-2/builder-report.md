# Independent reconstruction

This package was created from the 21 TypeScript goal definitions, shared review
metadata, index, and five judge resources supplied under `goals/`. Those files
were read as the complete specification and were not edited. No original
Agrestic source, documentation, history, dependency links, or earlier
reconstruction was inspected. All development files live in this directory.

## Decisions required by the goals

- The goals describe concepts and invariants, but not concrete method signatures.
  This implementation uses `Engine({goals,store,signer,trust,now})`, explicit signed
  request objects, and immutable returned records. `goal`, `resolve`, `read`,
  `check`, `submit`, and `series` are also exported.
- `owner` is a named identity string. The external identity authority is
  responsible for authenticating people, teams, and their decision processes.
  Agents must carry `onBehalfOf`; trusted credentials bind identity, public key,
  and expiry. Local helper keys default to one hour. Production identity issuance
  and rotation belong to the harness; this package does not invent an identity
  service. Trust must validate the complete credential, not just a claimed ID.
- Lifecycle defaults to active, as the supplied goals omit an explicit state.
  Active/waiting/blocked goals require a next review. Terminal goals need none.
- The supplied `governedBy` syntax is accepted alongside `governs`. Governance is
  transitive and root first; serves does not imply governance. Both edge types
  reject cycles and unknown goals.
- Measure identity is exactly input, version, and unit. Function source is not
  hashed. Authors must bump versions when semantics change, as requested. Runtime
  purity of caller-supplied functions is a contract, not a JavaScript sandbox.
- Fixed choices use canonical structural equality. Open inherited rules delegate
  descendant changes. Independent governing branches must agree or intersect.
  Effective merged rules name the last tightening goal; lockfiles omit executable
  callbacks while retaining measure identities and bounds.
- A workspace is one branch. A submit can name several goals in that workspace;
  it checks their union and records that union's target set for certification.
  Cross-workspace atomic application was not specified and is explicitly refused.
  The submit's designated target owns its record chain; quantities name the
  binding goals, so policies without workspaces read the governed records.
- In-memory states are content-addressed file dictionaries, with null-valued patch
  entries deleting files. Git changes are commits descending from their stated
  base. Git merge candidates are deterministic commits, allowing evidence gathered
  after check to match submit when no intervening head movement occurs.
- Store writes prepare immutable objects, then atomically compare-and-swap records,
  workspace heads, and claim refs. Per-store workspace queues order local callers.
  Racing external writers cause fresh check retries, bounded at eight; sustained
  contention returns a retryable Conflict. Claims and observations also use CAS.
  There is no durable distributed FIFO service: Git CAS serializes actual lands.
- Every record is signed by the actor and co-signed by the engine. Attested input
  bodies are retained in records, in addition to their hashes, for replay. The
  same record model carries claim/checkpoint/release metadata, judgments, outcomes,
  land certificates, and rejections. Release is represented by a claim record
  marked released because the specification supplies no separate release kind.
- The specified tension between “submit is the only write” and “claims,
  checkpoints, observations and judgments ... are their own calls” is interpreted
  as one signed transactional write path with separate public operation methods.
- Overrides use the override record kind as an exceptional land. They retain all
  failed/unknown results, name the exact bypassed holds, and return a concrete
  repair goal. Successful later observations or lands resolve the override when
  every bypassed hold passes. Expired overrides cannot be renewed to evade repair.
- Judge execution is external. `agent` defines a stable judge, matching the
  supplied judge file's import. The harness supplies a definition commit, exact
  subject, score, and rationale. The engine validates scale membership and rejects
  self-grading through the transitive serves graph. Operator records are separate.
- Quantitative smoothing is a trailing median over a sample-count window. Noise
  is the full repeated-state range. Trends use median pairwise slopes and a
  deterministic approximate 95% bootstrap interval widened by noise. This is a
  conservative engineering summary, not a validated statistical forecasting
  model. Fewer than three pairwise slopes produce no interval or forecast. Date
  ranges include half-day endpoint uncertainty and never collapse to one ETA.
  Agreement uses pair counts and mean absolute score differences; thresholds for
  acting on calibration are left to the harness. Ratchets never mutate bounds.
- The package exposes lockfile serialization rather than writing goal files or a
  checkout itself. `agrestic.lock` here is generated from the supplied own goals.
  The harness adopts goal-file changes with `setGoals`; effective loosening needs
  the imposing owner's trusted credential. This method cannot independently prove
  that supplied JavaScript definitions came from a particular Git commit: loading
  the correct files is a harness responsibility.

## Organization

`src/index.ts` introduces the narrative in the specified order: goal, graph,
inputs, measurement, records, stores, claims, submit, read, series, signals,
judges, engine. Each module has a one-job header. Store implementations and queue
coordination stay out of the engine. The engine delegates domain work rather
than implementing it again. There is no CLI, server, internal agent runner,
scheduler, database, or runtime dependency.

## Validation

- `npm run typecheck`: passed, strict TypeScript, including all unchanged supplied
  goals and the supplied reusable judge definition.
- `npm run build`: passed; ESM JavaScript and declarations emitted to `dist`.
- `npm test`: **51 passed, 0 failed**. Tests cover graph conflicts and delegation,
  lifecycle, content-addressed attestations, tamper rejection, no self-grading,
  signatures, union holds, stale candidates, merge conflicts, queue ordering,
  CAS races, idempotency, certification and recertification, ownership of
  loosening, claims/checkpoints/expiry/completion, break-glass and repair,
  expected outcomes, time-series noise/trends/ratchets, and calibration.
- Four real bare-repository tests exercise Git record recovery and signatures,
  merge-tree carry and conflicts, atomic failed ref transactions, and exclusive
  claim ref creation/deletion.
- All 21 supplied goals imported successfully through the package's own exported
  API and resolved into `agrestic.lock`.
- `npm pack --dry-run --json`: passed; inspection saved as `package-audit.json`.
  Only distribution files, README, license, and package metadata enter the tarball.
- Runtime dependencies: none. Development dependencies: TypeScript and Node types.

The environment did not initially expose Node on PATH. A generic installed Node
26 runtime was used. Installing generic development packages required the allowed
network escalation after sandbox DNS failed. npm's default cache was not writable,
so package operations used a cache inside this reconstruction directory. No
package was published and no external Git repository was changed.
