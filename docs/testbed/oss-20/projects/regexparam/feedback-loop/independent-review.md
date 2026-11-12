# Independent review: feedback-assisted repair

Result: **pass for the registered scope**. This is a feedback-assisted repair demonstration, not an independent fresh-context reconstruction. No material correctness defect was reproduced in this review. The repaired implementation was copied to a separate temporary directory; no attempt or original artifact was modified.

The pinned stable suite reproduced 11/11 passes and the extra suite reproduced 3/3 passes. Attempt 0 records C10 failing and the other 13 cases passing; attempt 1 records C10 passing and all other 13 still passing. Both measurements bind the exact candidate archive/files, results, requirements, probes, engine, harness and configuration checked by this review. The recorded engine verdict changes from fail to pass. The driver invokes the actual Engine.check with signed acceptance inputs over the hashed evidence subject; it does not substitute a hand-written verdict.

All 31 files in the original iteration-2 directory match original-preservation.json, including frozen source, frozen bundle, original evaluation, measurement and archive. Both files in the current project goal bundle also match. The original source, requirement bundle, probe suite, engine, loop and replay hashes match run-1/pinned-inputs.json. Candidate file and archive identities match for both attempts.

The code change is general: absent optional parameters and wildcard segments become a null omission sentinel, while literal empty segments retain their route position. There are no case IDs or example path literals in the implementation. Four additional varied route/value assertions passed, covering renamed parameters, following literals, trailing slash preservation and falsy supplied values; their exact inputs/results are in the JSON report. Parsing is unchanged.

The harness enforces finite per-process timeouts, a separate finite handoff deadline, a maxRepairs budget, complete unique registered case IDs and mappings, full acceptance-entry coverage, fresh probe processes, frozen candidate/archive verification, prior-attempt verification and original-input verification before/after repair. The seven harness tests passed, including subprocess crashes, malformed/missing/duplicate/remapped evidence, mutation, timeouts, exhausted/zero budgets and handoff deadlines. This is a trusted local instruction-only runner. Its hash checks detect changes; they do not constitute an adversarial security sandbox. This disclosed execution model is appropriate to the scoped demonstration.

Exact reproduction commands (repository working directory /Users/kyle/Code/agrestic):

```sh
/Users/kyle/.nvm/versions/node/v26.13.0/bin/node /tmp/review-feedback.mjs
/Users/kyle/.nvm/versions/node/v26.13.0/bin/node /Users/kyle/Code/agrestic/docs/testbed/oss-20/projects/regexparam/feedback-loop/suite/stable-probes.mjs /var/folders/wr/mkscfq015635wdwr808_7jvh0000gn/T/regexparam-independent-1Atpe4
/Users/kyle/.nvm/versions/node/v26.13.0/bin/node /Users/kyle/Code/agrestic/docs/testbed/oss-20/projects/regexparam/feedback-loop/suite/extra-probes.mjs /var/folders/wr/mkscfq015635wdwr808_7jvh0000gn/T/regexparam-independent-1Atpe4/index.js
/Users/kyle/.nvm/versions/node/v26.13.0/bin/node --test scripts/testbed/loop.test.mjs
```

The first command performed the manifest/evidence checks, copied the candidate, executed the remaining commands with deadlines, and ran the additional assertions. All exited zero. Full suite rows, commands, candidate diff and harness test output are retained in independent-review.json beside this document. Passing these finite probes establishes scoped acceptance rather than universal equivalence.
