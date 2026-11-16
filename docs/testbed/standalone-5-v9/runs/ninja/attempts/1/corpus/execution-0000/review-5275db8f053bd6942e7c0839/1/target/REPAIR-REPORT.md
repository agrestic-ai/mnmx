# Repair report

All scope references below are to goal `ninja-build`.

- `manifest`, `incremental`, `command-change`: JavaScript prototype-bearing dictionaries treated user keys as inherited properties. Global, rule, edge and persisted state dictionaries now use safe own-key storage. Audited rule names, variable names and output identities, including inherited names.
- `incremental`, `depfile`, `command-change`: a fixed state filename could overwrite an input, output or depfile. State now uses a tagged file selected from unoccupied names and skips existing unrecognized files. Audited declared input/output paths and expanded depfile paths. The state is shared across manifest switches to retain command identity.
- `incremental`, `failure`, `depfile`: a failed rerun left an earlier success record valid even when the command changed the output. The previous record is removed before execution and restored only after command and depfile processing succeed.
- `implicit`, `depfile`, `failure`: discovered and declared dependency membership was conflated, allowing a missing declared dependency when also in a depfile. Validation now independently checks declared inputs, including order-only inputs.
- `manifest`, `graph`, `order-only`: trailing slash aliases were not canonicalized; path normalization now applies consistently to outputs, dependencies and CLI targets.
- `graph`, `failure`, `parallel`, `dry-run`: recursive validation and scheduling overflowed on deep graphs. Iterative postorder validation schedules dependencies before consumers while retaining promise-based parallel execution and cycle detection.
- `graph`, `incremental`: inputless multi-output phony edges shared the existence status of all outputs. Consumers now use the specific requested output's existence and timestamp. Existing phony aggregation and order-only propagation were retained.

## Executed checks

- `node --check artifact/index.mjs`: passed.
- Executed every `checks[].command` from `repair-checks/manifest.json` via Node `spawnSync` in manifest order. All 20 processes exited 0 and each reported `status: pass` (checks 0000–0019), including all previously passing checks.
- Ran an independent temporary-directory Node fixture with a `constructor` global, rule `toString`, output `constructor`, and preexisting `.ninja-rebuild-internal-0.json`: two invocations exited 0, output remained one `value` line, and the preexisting file remained `user data`.
- Ran an independent dry-run fixture with a two-node phony cycle: exit 1 with a cycle diagnostic.

These results are executed evidence for the tested cases, not proof of all possible manifests. The implementation remains limited to the requirements' stated scope; concurrent separate CLI invocations and filesystem races are not covered. State-file ownership is identified by a format tag; an unrelated user file deliberately containing that exact internal format could be mistaken for state.
