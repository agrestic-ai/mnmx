# Kanboard null-request crash classification calibration

The exact unmodified retained probe reports `infrastructure: fetch failed` on the frozen v11 candidate, after its authenticated `getAllProjects` control succeeds. The child stderr records an uncaught TypeError reading `null.id`, followed by an Undici closed-socket error. The same probe passes against the pinned original. Public entrypoints were executed from disposable copies; no candidate implementation was inspected to design a fix or manually patched.

The versioned corrected probe preserves the JSON-RPC response assertion. It changes only classification when the controlled null request loses its response after readiness: a recognized connection loss or ordinary child exit is `fail`; permission/resource/tool errors, termination signals and unknown exceptions remain `infrastructure`. Pre-readiness behavior remains unchanged. The correction does not replace all fetch failures with product failures.

## Executed proof

| Target | Corrected result |
|---|---|
| Frozen v11 candidate, twice | fail |
| Pinned original, twice | pass |
| Synthetic structured JSON-RPC error | pass |
| Synthetic HTTP 500 with plain-text server error | fail |
| Synthetic exit after valid authenticated control | fail |
| Synthetic disconnect after valid authenticated control | fail |
| Synthetic unavailable loopback environment (`EPERM` on reservation) | infrastructure |

The probe does not introduce an HTTP 200 requirement; the original predicate evaluates JSON-RPC error structure. The HTTP 500 fixture fails because its response is a plain-text server error. The unavailable-environment proof injects a controlled `net.Server.listen` permission error into the evaluator process, not into an artifact. All run commands, stdout/stderr, exit metadata, target identities and unchanged-source checks are retained under `evidence/`.

`calibration.json` maps the old case to its versioned replacement and binds both probe hashes. Adopt the corrected source, case mapping and hash only in a new cohort before freezing inputs; do not change v11 or previous admitted source files. This is evaluator calibration, not a goal change or a successful artifact repair. The original v11 interruptions remain valid historical records.

`reproduce.mjs` documents the unmodified reproduction; `prove.mjs` documents the corrected original/candidate and synthetic checks. Proof outputs refuse overwrite. Use a new copy of this calibration directory for a new execution.
