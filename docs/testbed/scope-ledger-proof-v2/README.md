# Persistent scope ledger proof — 0.5.1

The installed 0.5.1 harness preserves a scope decision across fresh runs and
prevents a reviewer from silently turning prior ambiguity into an acceptance gate.
A separately reviewed input revision permits a validated repair while preserving
the original decision. This is a deterministic command-adapter proof, **not a live
Terra/Sol experiment** and not a decision about Kanboard's actual batch obligation.

[Proof manifest](proof.json) identifies six fresh runs, seven preserved artifact
attempts, installed source hashes and the archived package. Every run's raw requests,
responses, frozen artifacts, checks, decisions and seals remain under `runs/`.

| Scenario | Outcome |
|---|---|
| First run records batch ambiguity | Current checks pass; scope remains unresolved; no probe admitted. |
| Fresh run calls that same expectation explicit | Conflict quarantined before executing/admitting a new probe; no repair spent; scope remains unresolved. |
| Required → unresolved → probe-assumption, then a fresh explicit review | Conflict stays latched; no probe admitted or repair spent; scope remains unresolved. |
| Separate synthetic reviewed input revision | Prior record remains intact and linked; the next run validates the probe and repairs the failed artifact in one attempt. |

The isolated consumer installed the package and its engine from local tarballs
with `--offline --ignore-scripts`. These tests ran from that consumer directory:

```sh
AGRESTIC_HARNESS_TEST_ENTRY=file:///tmp/agrestic-scope-runtime-051-20261117/consumer/node_modules/@agrestic/harness/src/harness.mjs \
node --test /Users/kyle/Code/agrestic/packages/harness/test/scope.test.mjs
```

The preserved proof additionally sets `AGRESTIC_SCOPE_PROOF_DIR` to a **new**
directory and uses `--test-name-pattern='two fresh runs|linked reviewed input revision|pending conflict survives a later'`.
A newly installed consumer needs its own absolute module path; archived runs retain
the exact original runtime path because resume verifies it. The fixture source is
archived in `runtime/proof-test.mjs`; execute the repository test or copy the
archived fixture to a `.test.mjs` file with the installed-entry environment set.

Validation: **44 harness tests, 26 helper/comparison tests, 12 installed-ledger tests,
and the three preserved proof tests passed**. The installed `scope-export` and
`scope-revise` CLI commands also passed; see `cli-0.json` and `cli-1.json`. The 0.5.1 package was built and installed offline using an isolated cache.
The earlier 0.5.0 packaging logs remain in proof-v1. No global cache permissions
were changed.

The test coverage includes stale bundle/hash rejection, immutable input and stage
checks, interrupted repair/resume, exact alias/relabel rejection, builder isolation,
nonbinding probe assumptions, independent expectations under one acceptance entry,
carry-forward pinning, and rejection of contradictory retained gates. Existing
no-ledger tests still pass.

The historical [Kanboard reversal and Mermaid probe-assumption audit](../standalone-iterations/REPORT-up-to-10.md)
informed the fixture design. Those original goals, judgments and artifacts were
not migrated or rewritten. Enabling the ledger on a historical cohort requires a
reviewed mapping of its retained gates, not an automatic choice between conflicting
interpretations.

The ledger matches explicit IDs/text, not arbitrary semantic paraphrases. Reviewers
must correctly map obligations and classify `scope.basis`; command adapters must
forward history to any separate adjudicator. Reviewed revision provenance is
recorded but not authenticated. Export includes completed, sealed decisions;
failed/unsealed execution evidence remains in its source run. A scope-qualified
`pass` is observed gate acceptance, not convergence.

## Superseded implementation and regression proof

Parent review found a bug in 0.5.0: scope resolution and retained-gate checks
looked only at the last record. A later probe-assumption or original-failed
observation could hide an earlier unresolved conflict, and an ordinary repeated
required decision could bypass it. The original [proof-v1](../scope-ledger-proof-v1/README.md)
did not cover this sequence. Its runtime, logs, artifacts and README remain
byte-identical historical evidence; this proof supersedes its implementation claim.
[Preserved identities](preserved-v1-identities.json) record that verification.

Version 0.5.1 derives a pending-conflict latch from the complete expectation chain.
Only an explicit reviewed input revision clears it. Import validation rejects
ordinary binding resets, while nonbinding observations remain allowed without
clearing the latch. Reporting, gate checks and fresh admissions use the same
pending state. The new preserved scenario records a conflict and a later
probe-assumption in its first run, exports that history, then confirms a fresh
explicit reviewer cannot admit the expectation in a second run. Tests additionally
cover original-failed/original-defect tails and same-disposition resets, and verify
that a reviewed revision clears the pending state.

The tests also reject nonstring expectation IDs (including null and numbers) in
imported ledgers and command-adapter findings before regex validation. Corrected
probe assumptions without a prior scope conflict still remain eligible. These
changes do not resolve the historical Kanboard protocol interpretation.
