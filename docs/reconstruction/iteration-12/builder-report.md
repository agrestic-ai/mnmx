# Builder report

## Reconstruction boundary

I read the supplied `bundle/goals` files, including all judge rubrics, and built only in the empty candidate directory. I did not inspect another project copy, repository history, earlier runs or evaluation artifacts. The bundle was not edited. `goals/` is a copied local requirements fixture.

## Delivered

An ESM TypeScript package named `@agrestic/engine`, MIT licensed, with strict compilation, declarations, no runtime dependencies and no executable/network surface. The entry point exports the required API and an `Engine` with read/check/submit, claims, observations, judgments, reviews and historical views.

Concept modules cover goal definitions and typed facets; graph and lock resolution; attested inputs; three-valued measurement; Ed25519 signing and verified chains; atomic memory and real Git stores; claims; queued submit and preview; certification/read; series; signals and rollups; judgments and calibration; engine coordination. README documents concrete public calls and trust ownership. `agrestic.lock` contains the supplied goals' resolved workspace rules and digest.

## Decisions and ambiguities

- No prior API schema was supplied beyond export names and semantics. Calls use object arguments; evidence uses `{from,state,payload}`, a signer and content hash. `Engine` holds dependencies. Low-level concept functions also accept an operation context.
- Identity categories use `op:`, `team:`, `role:`, `agent:`, `runner:` and `engine:` prefixes. Trust is exclusively explicit KeyRing membership. Multiple public keys per identity support session keys.
- Live goals default to active and require a review. Finished/stopped goals may omit it. `goal.with` defaults are overridable without narrowing alternative review forms.
- Acceptance is an object map, matching the supplied files. Duplicate object-literal properties are rejected by TypeScript; JavaScript has already discarded duplicates before a runtime function sees the object, so runtime cannot recover that information.
- Quantity identity is input, version and unit. Callback changes require an author-controlled version bump. Mechanical judgment provenance is enforced by input namespace, not payload inspection.
- Memory state is an immutable map of UTF-8 file strings; patches use null for deletion. Git state/change are commit IDs and a workspace is a branch name. Multiple targets in one transaction must produce the same candidate.
- Candidate commits on moved Git heads use merge-tree, both parent IDs and fixed timestamp/author metadata. Git refs are mutated without checkout. Unreachable objects created before a failed Git ref transaction are not authoritative state.
- All governing bounds are resolved before execution; closed bounds cannot be loosened by descendants. An open bound permits a looser descendant declaration, while the resolved intersection still keeps the strongest applicable threshold under the “holds only tighten” law.
- A ratchet waits for a full window of fully populated smoothed windows, never proposes with unknown noise, and uses the specified smoothed-value-minus-band proposal, clamped toward the target. This intentionally conservative warmup takes `2*window-1` samples.
- Robust trends use the median of pairwise slopes and an empirical 5–95% slope interval. Forecasts require a nonzero-width positive future range. These are descriptive uncertainty intervals, not a statistical coverage guarantee.
- Declared direction overrides the default; max-bound quantities default downward and other quantities upward. Rejected submissions never contribute to trajectories. Observe records measure repeated unchanged states for noise.
- Judge revisions are supplied with each non-operator judgment; if pinned in the definition they must match. Operators can score without a judge identity. Goal snapshots are preserved in records.
- Review expectations temporarily override the file review until a later observation. Override repair goals have deterministic request-derived IDs and are returned for harness adoption, never silently inserted in the in-force graph.
- Claim estimates are hours. Claim authority is checked during evaluation and then guarded by a compare-and-swap token in the landing transaction, allowing authorized work to commit just after expiry.
- A bounded concurrent-write retry count defaults to three additional attempts. Each attempt re-evaluates the current candidate; an exhausted attempt writes no partial outcome. Rejections are signed and persist all blocks.
- Side calls are distinct methods sharing the record/signing path. Only submit has a required exactly-once request replay contract.
- The phases describe external pilot adoption. No external repository, CI account, model runner or live deployment was supplied, so these are included as goals rather than fabricated operational evidence.

## Validation

`npm test` performs the package build, strict source checking, strict typechecking of all 38 supplied goal definitions, negative type fixtures, and 67 passing behavioral tests. Every tagged title names exactly one existing acceptance entry, checked by the suite. Tests include real Git refs and merge-tree, atomic failed updates, trusted input admission, exact state binding, approval substitution refusals, replay from stored evidence, dual signatures, altered/reordered chains, stale certification and observe, multi-target outcomes, idempotent lands/rejects, queued stale-base work, conflict re-evaluation, immutable in-force definitions, break-glass/repair-only rules, claim lock/expiry/CAS, judge isolation, series noise and no-single-date forecasts. `npm pack --dry-run` verified that declared JavaScript and declarations are included with README and LICENSE.

The generic npm cache was not writable under the sandbox. I copied it into the allowed temporary directory and installed the three exact supplied cached development tarballs offline. No runtime package was added.

## Known limitations

- The suite demonstrates 67 named acceptance entries, not every acceptance entry in the entire supplied goals. In particular, external pilot phases are not demonstrated; the package does not claim its own demonstrated holds all pass.
- Git record enumeration, request lookup and feedback views read histories. Signature verification is incremental, but prefix equality checks still compare already-verified records to detect mutable-store corruption. This prioritizes corruption detection and does not fully meet the strongest history-independent cost aspiration.
- The store API is synchronous and Git operations spawn the Git binary. It is appropriate for a headless harness but not tuned for very large histories or high-throughput servers.
- Statistical intervals are empirical robust summaries. Calibration computes pair agreement from recorded scores; repeated operator ratings can contribute multiple comparisons.
- Key storage, key revocation policy, external runner execution, fetching commits, goal loading after lands, adoption of returned repair goals and external CI enforcement belong to the harness.
- No claim is made that qualitative code-review rubric goals have been independently judged. The source is organized by the requested concepts and has no external reference implementation assumptions.
