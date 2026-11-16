# Repair report

## Failure classes and scope audited

- `ninja-build/manifest`, `ninja-build/incremental`, `ninja-build/command-change`: ordinary JavaScript object prototypes interfered with variable names and output identities. Global, rule and edge binding dictionaries and persisted state now use own-key semantics, including after JSON deserialization. Audited variable precedence, output keys, and command identity.
- `ninja-build/incremental`, `ninja-build/depfile`: fixed state filename could overwrite a declared output, input, or depfile. State now uses a marked, numbered working-directory file selected after checking manifest paths, evaluated depfile paths, and existing user files. Audited multiple outputs, inputs, depfiles, and manifest switching. Existing marked state is reused when available.
- `ninja-build/incremental`, `ninja-build/failure`, `ninja-build/depfile`: an earlier successful record survived a failed rebuild, allowing a partial output to appear clean. The record is invalidated and persisted before command execution; only success and successful depfile parsing restore it. Audited retry and dependent execution.
- `ninja-build/manifest`, `ninja-build/graph`, `ninja-build/order-only`: trailing slashes survived path normalization, so aliases did not resolve to producers or CLI targets. Normalize trailing slashes consistently on all graph paths.
- `ninja-build/graph`, `ninja-build/failure`: recursive validation and scheduling overflowed for deep graphs. Iterative postorder traversal validates cycles and schedules producer promises before consumers. Audited shared dependencies, cycles and phony chains.
- `ninja-build/depfile`, `ninja-build/order-only`: a discovered normal dependency also present as order-only was suppressed when propagating producer changes. Normal dependency membership now takes precedence for dirtiness, while order-only-only edges still affect ordering alone.

## Executed checks

- `node --check artifact/index.mjs`: passed.
- Executed every `checks[].command` in `repair-checks/manifest.json` using Node `spawnSync` with each exact command array. All 26 commands exited 0 and reported `status: pass`, including all earlier passing and failing checks.
- Executed a Node sibling fixture using `spawnSync` against the CLI: an existing user-owned `.ninja-reconstruction-0.json`, a `constructor` variable and output, an unchanged rebuild, and a dependency cycle all behaved as expected. The command exited 0 and printed `PASS`.

## Limitations and assumptions

The implementation remains limited to the syntax and behavior explicitly scoped in requirements; excluded Ninja features remain unsupported. State filenames are selected from a numbered private namespace, with a marker to recognize prior state; this assumes unrelated user data does not deliberately impersonate that marker and its serialized structure. The retained checks and sibling fixture are executed evidence, not a claim of exhaustive coverage.
