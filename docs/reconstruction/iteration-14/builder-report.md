# Reconstruction report

The scoped package is implemented from the supplied goal bundle. No original
source, repository history, previous candidate, or evaluation material was read.
Only the bundle, this candidate, and generic Node/npm/TypeScript tooling were
used. The bundle was not modified. No deployment, publication, commit, or original
repository modification occurred.

## Implemented behavior

The package provides typed goals and shared defaults; independent serves and
governs graphs; transitive tightening resolution and lockfile diffs; canonical
Ed25519 signing; identity-bound trust and independently attested inputs; explicit
pass/fail/unknown measurement; dual-signed record chains; atomic memory and Git
stores; resumable claims; queued, retryable, multi-target submit and write-free
check; rejection replay; expiring person-only overrides and repair goals;
observations and certification; independent judgments and scoped calibration;
identity-separated robust series, conservative forecast ranges and ratchets; and
signals with transitive feedback rollup.

Both concrete stores implement the same validated write contract. The Git store
uses actual record commits, claim refs and branch refs, and never edits the
working tree. Reopening verifies the signed chain. Warm reads verify only an
appended suffix; rewinds are refused. Derived request, certificate, landing-actor,
open-override and pending-expectation indexes are reconstructed from signed truth.

The supplied goal files are retained in `goals/`, typechecked against the rebuilt
package, and resolved in `agrestic.lock`. Every local executable acceptance entry
has a matching test title. Sixteen external pilot/roadmap entries remain
explicitly unclaimed in the evidence inventory.

## Assumptions and ambiguity resolutions

1. The bundle specifies public concepts and required names, not existing call
   signatures. The package uses typed object requests and an exported `Engine`
   with `read`, `check`, `submit`, `claim`, `checkpoint`, `release`, `observe`,
   `judgment`, `series`, `signals`, `history`, and `reviews` methods. Supporting
   standalone types/functions are exported from the documented entry point.
2. A single submit carries one change and candidate. Multiple targets must own
   the same workspace. This rejects contradictory independent-workspace targets
   instead of silently landing work outside a target's workspace.
3. Workspaces are existing named branches for Git and initial file maps for
   memory. A memory change is a patch; a Git change is a commit. Memory seeding is
   setup, not an engine land. An external head move may become uncertified.
4. Inputs have `from`, `subject`, payload, verified signer, signature, and content
   hash. The subject is the exact candidate head. Approval payloads are `true` or
   `{approved: true}`; payload identity labels never substitute for the signer.
5. Approval `hold: true` is normalized to `{required: true}`, which is also
   accepted. The supplied goal format otherwise remains unchanged. Runtime
   validation complements negative strict-TypeScript fixtures.
6. Acceptance objects cannot reveal keys already overwritten by JavaScript.
   Pair-array acceptance input detects duplicate ids at runtime; duplicate
   literal object keys are a TypeScript error. Empty and invalid entries are
   always refused. Demonstrated input is per-goal and counts missing known ids.
7. Identity prefixes determine their declared role; only the trust ring makes
   an identity real. It permits several public keys per identity for rotation or
   sessions. It does not fetch keys or impersonate the account holder.
8. The definition revision of a judge is supplied with each non-operator
   judgment. An optional pinned revision in the goal must agree. Ambiguous
   historical revisions are refused unless explicitly selected.
9. The statistical window is a count of observations, default five. Smoothing is
   a trailing mean, velocity is a Theil–Sen slope, and improvement direction is
   explicit or inferred from a max versus min hold. The noise band is a declared
   absolute spread or the largest repeated-head spread. Sen rank intervals use
   Kendall variance and a 1.96 critical value; fewer than five distinct times
   abstain. Point ETAs, even equal endpoint pairs, are refused. Ratchets cap at
   the target and remain proposals only.
10. Calibration counts score pairs on the same goal and subject, grouped by
    judge id and revision. Repeated independent scores create additional pairs;
    distinct operators form operator pairs. Tolerance is absolute score distance.
11. Claim authorization occurs after measurement and immediately before the
    signed write. The claim pointer is checked atomically with the land. Expiry
    is inclusive. A transaction authorized just before expiry may commit after.
12. Overrides default to 72 hours, bypass exactly the nonpassing mechanical
    holds, and preserve each failed/unknown result. Their repair goal is usable
    before harness adoption; unknown unrelated `serves` ids are rejected.
13. Request ids identify submissions across all goals in the loaded engine.
    Their prior outcome wins on replay. Side-call ids should be unique; they are
    ordinary signed records, not submit variants.
14. Immutable Git object preparation precedes the ref transaction. A failed CAS
    can leave unreachable objects, but cannot leave authoritative records,
    claims, inputs, or workspace refs partially changed. Git itself enforces
    transaction atomicity; memory validates and compares before applying changes.
15. The lock covers resolved workspace obligations and complete measure
    identities. Callback purity and version bumps are author responsibilities;
    function source text is not a portable identity. Definition reload creates a
    new engine/projection and can make old certification stale.
16. Pilot phases describe external adoption and elapsed operational evidence,
    including four-week thresholds. No pilot repository, CI authority, elapsed
    observations, or deployment authorization was supplied, and deployment was
    explicitly forbidden. They are preserved as goals, not faked by local tests.
17. Qualitative code rubrics are review obligations. The implementation provides
    concept-named modules, a reading order, counter evidence and test evidence;
    it does not invent independent human/agent rubric scores for itself.

## Validation and causal evidence

`npm test` builds the package, strictly typechecks the supplied goal files and
negative facet examples, and executes actual Node test events. Its runner rejects
multiple or nonexistent acceptance tags and derives per-goal demonstrated entries
only from passing runtime tests. `evidence/test-results.json` includes every actual
title, outcome and tag; `evidence/test-run.log` is the human-readable execution.

The behavioral suite covers memory and real Git end to end. Refusal fixtures
include independent valid controls, such as two correctly signed records sharing
the true old tip for duplicate-append refusal. Signature fixtures recompute the
record content hash and, where appropriate, the independent engine signature so
an earlier hash guard cannot masquerade as actor-signature verification. The
claim-race fixture releases and recreates a real signed claim under another
actor while the original submit is pending, and checks that the new holder's
claim survives. Real Git tests cover deterministic merge-tree candidates,
reopening, unchanged working files, CAS failures, claims, independent appends,
and rejected external rewinds.

`evidence/clause-inventory.json` maps actual tagged tests to the supplied entry,
its sentence/conjunction clauses, fixture calls, and exact detecting assertions
with source locations. It exposes unclaimed external roadmap entries rather than
silently marking them demonstrated.

`npm run mutations` makes isolated copies of built modules and byte-identical
shipped tests. Twenty-seven selected executable faults all fail the named test:
owner/lifecycle/provenance, governance authority, candidate and approver checks,
both signatures, duplicate appends, chain links, claim expiry/holder/completion,
preview and replay, expired repair rules, accountable identity, noise, point ETA,
whole ratchet window, measure and judge identities, score scale, self-scoring,
drift prerequisites and expected-outcome clearing. The exact replacement,
baseline and mutant exit status, command, unchanged test SHA-256, and assertion
TAP log are retained. No setup or compilation failure is credited. This finite
fault model is not exhaustive proof; unmutated clauses and Git's own internal
transaction implementation are not claimed to have causal mutation coverage.

Memory counter experiments use 10, 100 and 1000 retained observations with equal
current state, operations and outputs. Warm read/replay/preview/write have equal
retrieval, traversal, decoding, copying, serialization and verification counts.
Read/replay/preview traverse no prefix, and a single write traverses one new
record. Real-Git experiments use 4 and 16 retained observations and count actual
Git commands, decodes, bytes, serialization, signatures and suffix traversal;
warmed counts are identical. Cold reconstruction is reported separately and grows
with the chain. Full history and historical analytics intentionally cost their
selected input/output size; robust slope fitting is quadratic in the selected
window, not total retained history. Projection memory grows with indexed records
and currently relevant state; it is discarded and rebuilt when an engine reloads.

## Known limitations and explicit nonclaims

- No live external CI, branch protection, four-week pilot result, external judge
  service, or deployment is included. Those belong to the preserved roadmap.
- Statistical intervals use a documented asymptotic rank approximation, not a
  universal guarantee for dependent observations. Sparse or ambiguous data
  abstains. No point forecast is presented as a range.
- The finite mutation set establishes causal evidence only for its stated fault
  model. Inventory and passing tag counts are not an exhaustive correctness proof.
- Git needs a local binary supporting the merge-tree options used. Ref updates
  intentionally do not refresh an existing checked-out working tree/index.
- Measures and judge execution are supplied by a trusted harness. The engine
  cannot establish that a callback is pure or that a harness has truthfully named
  model-derived inputs; it enforces declared namespaces and cryptographic trust.

## Final verified snapshot

- Strict source build and `npm run typecheck`: pass.
- Supplied goal modules and positive/negative facet type fixtures: pass.
- `npm test`: **119 passed, 0 failed, 0 mistagged**.
- Isolated executable mutation cases: **27 detected, 0 survived, 0 setup or
  compilation failures credited**.
- Memory and real-Git warm-cost equality experiments: pass; cold work is separate.
- Offline `npm pack`: produced `evidence/agrestic-engine-0.1.0.tgz` with the named
  JavaScript entry point, declaration entry point, README, license and package
  metadata. Runtime dependency count is zero.
- Installed the tarball into `evidence/consumer`; its own resolved package import
  completed attested signed submission, certification and request replay. Strict
  TypeScript compilation against the installed declarations passed.
- Recursive comparison confirms candidate `goals/` exactly matches the supplied
  bundle's `goals/`; the bundle remained unchanged.
