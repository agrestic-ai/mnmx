# Repair report

## Failure classes and scope audited

- `ninja-build/manifest`, `ninja-build/incremental`: JavaScript prototype-bearing dictionaries treated valid names as inherited properties. Global, rule, edge and persisted-record dictionaries now use own-key-safe storage. Audited variable expansion and output identities, including `constructor` and `__proto__`.
- `ninja-build/incremental`, `ninja-build/depfile`: a fixed state filename overwrote user inputs, outputs and depfiles. State now selects a signed, available filename outside declared graph paths and depfiles, preserving pre-existing unrelated files. Audited command changes and state reuse across invocations.
- `ninja-build/incremental`, `ninja-build/order-only`, `ninja-build/graph`: output timestamps were conflated with edge timestamps, order-only phony dependencies propagated dirtiness, and zero timestamps were mistaken for missing files. Track timestamps per output, propagate only normal phony dependencies, and distinguish missing files from epoch timestamps. Audited multi-output edges, existing and absent inputless phonies, missing outputs, and ordinary phony chains.
- `ninja-build/implicit`, `ninja-build/depfile`: a dependency appearing both in a depfile and the manifest was mistakenly treated as optional. Declared dependencies now remain mandatory; discovered-only missing dependencies still dirty their consumer. Audited producer traversal and missing declared inputs.
- `ninja-build/incremental`, `ninja-build/failure`: previous success survived a later failed command. The previous record is invalidated before execution, so a partial output is retried. Audited recovery and command identity.
- `ninja-build/manifest`, `ninja-build/graph`: path normalization retained trailing slashes and recursive graph traversal overflowed for deep graphs. Normalize trailing slashes and use iterative dependency ordering and cycle detection. Audited requested targets, order-only inputs, deep phony chains and cycles.

## Executed evidence

- Executed every `checks[].command` from `repair-checks/manifest.json` using a Node `spawnSync` loop, with each command's exact argv from the manifest. All 22 returned process exit 0 and reported `status: pass` (0000 through 0021). This includes all previously passing checks.
- `node --check artifact/index.mjs`: passed.
- Executed a separate Node temporary-fixture sibling probe using `node --input-type=module`: passed pre-existing state-name collision preservation, `constructor` variable expansion, two parallel edges followed by no-op, cycle diagnostic, and dry-run without output creation.

## Limitations and assumptions

The stated exclusions in requirements remain outside scope. State filenames are selected from numbered signed files; paths declared in the manifest and directly resolved depfile bindings are avoided. No independent acceptance results are implied by the checks above.
