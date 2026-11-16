# Repair report

Failure classes and scope audited:

- `ninja-build` / `incremental`, `graph`, `order-only`: phony nodes discarded effective regular-input timestamps and incorrectly propagated order-only changes. Phony summaries now preserve per-output timestamps, changes and force status through chains, excluding order-only dirtiness. Audited existing inputless phonies, multiple outputs, missing regenerated outputs and discovered dependencies.
- `ninja-build` / `manifest`, `incremental`: inherited JavaScript object properties collided with variable and output names. Variable and persistent-state dictionaries now have null prototypes. Audited edge and global variables and command identity.
- `ninja-build` / `incremental`, `depfile`, `command-change`: a fixed state filename overwrote user paths. State selection avoids declared inputs, outputs, depfiles and existing non-state files. Audited command changes, user inputs, outputs and depfiles. State is invalidated before executing a dirty command, so a partial failed command is retried (`incremental`, `failure`).
- `ninja-build` / `manifest`, `graph`, `order-only`: trailing separators were retained by path normalization. Canonical paths now match for declarations, dependencies and CLI targets.
- `ninja-build` / `graph`, `failure`, `parallel`: recursive traversal overflowed on deep graphs. Iterative validation and topological scheduling retain cycle checks and dependency ordering.

Executed evidence:

- `node --check artifact/index.mjs`: passed.
- Executed every command array in `repair-checks/manifest.json` using Node's `spawnSync`; all 26 exited 0 and reported pass, including earlier passing checks. Repeated after the final edit with the same result.
- A separate Node fixture checked a depfile named like the initial state candidate, an unchanged repeat, and an explicit dependency cycle; passed.

Limitations: state path selection protects paths declared by the manifest and its depfile bindings, as well as pre-existing files; arbitrary undeclared paths created by shell commands cannot be predicted. Scope exclusions remain those in requirements. No independent acceptance result is asserted.
