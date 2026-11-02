# Builder report — frozen reconstruction

Implemented solely from the supplied `goals/` tree, including every judge resource.
No other repository, sibling build, history, evaluation, or previous reconstruction
was inspected. Supplied goals and rubric files were not edited. The package is
`@agrestic/engine`, MIT, typed ESM, with no runtime dependencies.

## Implemented

The source follows the named concepts: goals, graph/resolution, inputs, measurement,
records, store interface and memory/Git implementations, claims, submit/check,
read, series, signals, judges, engine. Holds are presented first in read results.
The engine owns no runner, scheduler, server or CLI.

Mechanical resolution enforces separate DAGs, transitive root-first inheritance,
measure identities, tightening/open bounds and conflicts. `agrestic.lock` is generated
from all 21 supplied goals. Evidence is signed, content addressed and candidate-bound;
approvals use verified designated signer identities. Known judgment source evidence
and reserved judgment namespaces cannot become holds through callbacks.

Records are dual-signed and verify as per-goal linked chains. Memory CAS and Git
`update-ref` transactions group heads, all target records and claim completion.
Git prepares ref locks before authorization, and memory authorizes inside its
synchronous transaction. Retries re-evaluate candidates and policies. Claims,
checkpoints, release, observations, judgments and overrides are recorded; read
reports certification, review deadlines and unresolved overrides.

Judgment snapshots preserve old criteria. Public series retain workspace-less
goals' own judgments, separate judge revisions, exclude unrelated measures, and
never ratchet judgments. Calibration separates goal/subject/revision and operator
pair types. A real bare Git repository is exercised by the suite.

## Assumptions and ambiguities resolved

- Multi-target submits share exactly one workspace branch. Workspace-less targets
  may participate alongside a workspace target. Multiple distinct branches in one
  submit are explicitly refused because the goals specify a shared candidate head.
- Goal definitions and callback purity are harness responsibilities. The engine
  takes the in-force set; the harness adopts a landed replacement using `setGoals`.
  Callback identity is the declared input, version and unit, not function source.
- The trust map is the identity authority. Key rotation should use fresh identity
  identifiers and retain historical public keys for verification. Signer secrets
  are never stored by either store.
- Git changes must descend from their stated base. Merge-tree carries them forward;
  deterministic engine commit metadata keeps check and submit candidates identical
  for an unchanged snapshot. Unreachable Git objects may be written during preview,
  but no refs or records change.
- Git explicitly refuses repeated writes to one ref in a batch; memory permits a
  correctly extending sequence. Both reject invalid sequences atomically.
- Rejected submits are signed records. Validation errors such as prohibited judgment
  evidence and invalid accountable identities are refused before recording.

## Validation completed

- `npm test`: 35 passing behavioral tests, zero failures. Tests cover refusals and
  unchanged state, Git atomicity and CAS competition, multi-target rollback/retry,
  stale candidates, real merge-tree, replaced/expired claims, locked authorization,
  expired overrides and second bypass refusal, provenance, approval identity,
  independent DAGs, signature tampering, certification/observe, and judgment-series
  revision and historical-criteria conformance.
- `npm run typecheck`: passes under strict TypeScript with unchecked indexed access,
  including all supplied goal and judge TypeScript resources and the test suite.
- `npm run build`: passes; `dist` contains JavaScript and declarations.
- Loaded and resolved all 21 supplied goals and emitted `agrestic.lock`.
- `npm pack --ignore-scripts`: succeeds; tarball installed offline in `consumer/`.
- Consumer ESM import verifies required exports and package metadata; an independent
  strict TypeScript consumer compiles against packaged declarations.

The first consumer smoke attempt incorrectly used CommonJS require resolution on
an import-only ESM package; it was replaced with a real ESM consumer and passed.

## Known limitations

- Statistical intervals use conservative empirical pairwise-slope quantiles; they
  are descriptive robustness intervals, not a formally calibrated statistical
  confidence procedure. Forecasts deliberately return no result when ranges collapse.
- Signals are basic summaries. Drift does not yet require every relevant hold's
  latest land to pass; sizing currently matches actor/time rather than carrying
  exact completed scope links; override summaries expose expiry but not full age.
- `setGoals` trusts the harness's adoption authority; it does not enforce person
  authorization for a semantic goal-file loosening. `loosenings` exposes the
  mechanical diff for that policy, but automatic goal-file parsing is absent.
- Engine queue ordering is per instance; separate processes use CAS/retry rather
  than a globally persisted FIFO queue. Failed storage I/O throws without a partial
  ref transaction; exhausted CAS retries return an explicit conflict outcome.
- Identity trust data and externally executable callback definitions must be
  preserved by the harness to reproduce historical evaluations. No durable
  identity registry or callback sandbox is included.
- Self-grading protection covers identity and accountable identity on relevant
  recorded lands and locks observed chains; it does not infer aliases absent from
  trusted identity information.

Frozen after the validation above, ready for independent evaluation.
