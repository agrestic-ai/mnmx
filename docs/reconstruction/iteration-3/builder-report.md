# Reconstruction from goals only

The supplied `goals/` directory and all five judge rubrics were read as the
complete specification. No original implementation, history, documentation,
other reconstruction or evaluation material was inspected. Supplied files
were not edited. This implementation uses only Node built-ins and Git at
runtime. TypeScript and Node declarations are development dependencies.

## Implemented interpretation

The package follows the 13 concepts named in the code-fidelity rubric. The
entry point gives their reading order. `Engine` presents read/check/submit,
claims, observations, judgments, histories and signals. The standalone
functions take an explicit context. Exported `agent` creates the judge
reference required by the supplied judge definition.

Goals default to active and require a next review while live. Holds require
mechanical measures. Governs and governedBy are two syntaxes for accepted
edges; serves supplies upward feedback. Resolution detects cycles, conflicts,
loose inherited thresholds and changed fixed choices. Measure identity is
input/version/unit; changing the function without bumping its version is an
author error, as stated by the supplied goals. The lock serialization omits
functions and keeps stable identities and bound data.

Identities come from a harness trusted map. Identity keys are Ed25519 with
expiry. Agents need a known person as accountable identity. Artifact inputs
need a trusted runner; approval inputs need a designated trusted person.
Inputs and records carry signed timestamps, and historical verification uses
those timestamps. Full signed evidence is retained in outcome details in
addition to its hashes so the harness can rerun pure measures later.

The queue serializes writes sharing one Store instance. Cross-instance
writers contend through compare-and-swap, so a race raises a Conflict for the
harness to retry. Both stores reject multiple writes to one ref in a batch
(the specification explicitly permits this). Git uses immutable commit
objects and a single update-ref transaction; rejected transactions may leave
unreachable Git objects, never visible ledger or workspace mutations.
Machine-generated merge commits use deterministic metadata so check and
submit produce the same candidate ID. Real record times are in signed data.

A submit can atomically target several goals on one workspace, creates one
outcome record per target, and consumes its named claims in that transaction.
Cross-workspace atomic changes are refused because the specification describes
a shared candidate head. A rejection also creates one outcome per target.
Break-glass lands use the `override` record kind rather than two same-chain
records. They retain failed verdicts, the bypass policy and a returned repair
goal. Observations remeasure all holds and can resolve an override.

Claim estimates are hours. Claim authority is checked both before constructing
outcomes and inside the store transaction. Expiry is inclusive. Scope locks
are optional on submits unless a scope is named; claims are never implicitly
invented. Checkpoint data remains on the chain after release.

## Assumptions, ambiguity and candid limitations

- The goals prescribe behavior, not constructor or request field names. These
  API shapes are reconstructed choices, not claims of source compatibility.
- A harness is the trusted boundary for key issuance/revocation, judge execution,
  owner authorization and installation of new goal definitions. `setGoals`
  checks owner names against supplied authorization; it is not a signed policy
  adoption protocol. The harness writes returned lockfiles and repair goals.
- Node's synchronous Git calls give atomic ref CAS, but expiry is checked
  immediately before invoking update-ref; Git has no native wall-clock expiry
  predicate. An expiry during the subprocess's final milliseconds is a narrow
  boundary limitation. In-process memory commits have no await between guard
  validation and mutation.
- Git storage follows the repository object format assumed by standard SHA-1
  repositories (40-zero expected absent ref). SHA-256 Git repositories have
  not been tested.
- Durable idempotency searches goal chains in the current goal set. Removing
  a goal from that set removes it from default request lookup/audit; a harness
  should retain historical goals or query the store explicitly.
- Record-chain verification detects missing prefixes/middle links, reordering,
  duplicates, alterations and signature failures. Detecting removed suffixes
  requires the optional externally trusted expected tip.
- Series use median smoothing, median pairwise slopes, and an empirical slope
  envelope as a conservative interval. This is not a statistically calibrated
  coverage guarantee. Fewer than three landed points cannot forecast. Exact
  coincident forecast dates are suppressed. Reobservations estimate noise
  rather than adding movement to trajectories. No controller acts on signals.
- Signal views are intentionally basic: calibration groups goal, head and judge
  definition; historical operators are not collapsed to latest-per-operator.
  Sizing pairs claims to later scope lands, so repeated use of a scope is a
  potential ambiguity. Forecast/noise and ratchet behavior need domain-specific
  statistical validation before operational reliance.
- A combined numeric rule is labeled by its last tightening goal. Separate
  provenance for opposite ends of an interval is not represented; nuanced
  loosening authorization for an inherited minimum plus a local maximum is
  consequently coarser than an independently tracked bound model.
- The low-level store is a trusted harness interface: it validates chain links
  and atomicity, not signatures itself. Engine writes sign records; use
  verifyChain when rebuilding indexes or reading untrusted stored history.
- The implementation is compact and some modules use dense formatting. The
  concept mapping is strong, but readability and narrative dependency order
  could be improved; no claim is made to perfect rubric scores.

## Verification

`npm test` builds and runs behavioral Node tests, including real bare Git
repositories. Cases cover both stores' batch atomicity, competing CAS writes,
expired/replaced claims, a boundary expiry race, signed history tampering,
approval signer policy, verified-person accountability, stale evidence and
merge conflicts, multi-goal records/retry/rollback, overrides and repair,
observations/certification, self-judging, and evidence replay.

`npm run typecheck` includes every supplied goal and judge TypeScript import.
`npm run build` emits JavaScript and declarations to dist.
`npm pack --dry-run` checks the typed ESM MIT package payload.
