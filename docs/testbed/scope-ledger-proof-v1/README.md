# Persistent scope ledger proof

The installed 0.5.0 harness preserves a scope decision across fresh runs and
prevents a reviewer from silently turning prior ambiguity into an acceptance gate.
A separately reviewed input revision permits a validated repair while preserving
the original decision. This is a deterministic command-adapter proof, **not a live
Terra/Sol experiment** and not a decision about Kanboard's actual batch obligation.

[Proof manifest](proof.json) identifies four fresh runs, five preserved artifact
attempts, installed source hashes and the archived package. Every run's raw requests,
responses, frozen artifacts, checks, decisions and seals remain under `runs/`.

| Scenario | Outcome |
|---|---|
| First run records batch ambiguity | Current checks pass; scope remains unresolved; no probe admitted. |
| Fresh run calls that same expectation explicit | Conflict quarantined before executing/admitting a new probe; no repair spent; scope remains unresolved. |
| Separate synthetic reviewed input revision | Prior record remains intact and linked; the next run validates the probe and repairs the failed artifact in one attempt. |

The isolated consumer installed the package and its engine from local tarballs
with `--offline --ignore-scripts`. These tests ran from that consumer directory:

```sh
AGRESTIC_HARNESS_TEST_ENTRY=file:///tmp/agrestic-scope-runtime-20261117/consumer/node_modules/@agrestic/harness/src/harness.mjs \
node --test /Users/kyle/Code/agrestic/packages/harness/test/scope.test.mjs
```

The preserved proof additionally sets `AGRESTIC_SCOPE_PROOF_DIR` to a **new**
directory and uses `--test-name-pattern='two fresh runs|linked reviewed input revision'`.
A newly installed consumer needs its own absolute module path; archived runs retain
the exact original runtime path because resume verifies it. The fixture source is
archived in `runtime/proof-test.mjs`; execute the repository test or copy the
archived fixture to a `.test.mjs` file with the installed-entry environment set.

Validation: **41 harness tests, 26 helper/comparison tests, 9 installed-ledger tests,
and the two preserved proof tests passed**. The installed `scope-export` and
`scope-revise` CLI commands also passed; see `cli-0.json` and `cli-1.json`. Logs
include the initial npm-cache permission failure and successful isolated-cache
retry. No global cache permissions were changed.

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
