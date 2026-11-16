# Repair report

Failure class: the private state file was selected using exact declared-path equality only. A declared output below that filename requires the filename to be a directory, so the state file obstructed the build. The selector also attempted to read an existing directory as a file.

Scope and audit: `ninja-build` / `incremental` requires persistent successful state, missing-output rebuilds, no-op rebuilds, and retry after failure. `ninja-build` / `manifest` supplies normalized relative graph paths; `ninja-build` / `implicit`, `order-only`, and `depfile` add other paths that must not be overwritten or obstructed. `ninja-build` / `command-change` relies on the same state. The selector now excludes both ancestor and descendant overlaps with all declared outputs, inputs and depfiles, and skips existing non-state files and directories. State invalidation before running a command and persistence after success remain unchanged.

Executed evidence:

- Executed every `checks[].command` from `repair-checks/manifest.json` via Node `spawnSync`, with a 30-second per-check timeout. All 27 commands exited 0 and reported `pass`, including the new nested-output collision, failure/retry, input/output/depfile collisions, command changes, and phony and graph cases.
- Executed a separate temporary-fixture Node sibling check with an existing `.ninja-local-build-state` directory containing both a declared input and generated depfile; two builds succeeded and the output remained a single copy of the payload. Result: pass.

Limitations and assumptions: Selection is based on paths visible in the current manifest and its depfile bindings. If a later manifest introduces a path overlapping a previously chosen state file, the old file is not migrated or removed; this scenario was not exercised by the supplied failure. Filesystem races are excluded by the requirements. No claim is made about independent acceptance checks.
