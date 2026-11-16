# Repair report

## Failure classes and scope

- `ninja-build` / `manifest`, `incremental`: ordinary JavaScript objects interpreted special names as inherited properties. Global, rule, edge and state dictionaries now use prototype-free storage. Audited variable lookup, rule lookup and output-key persistence.
- `ninja-build` / `incremental`, `order-only`, `graph`, `depfile`: dirty propagation previously ignored successful non-phony rebuilds and included order-only changes in phony dirtiness. Explicit, implicit and discovered inputs now propagate producer rebuilds, while phony order-only inputs affect ordering only. Audited multi-output timestamps, absent inputless phony outputs, and discovered producers.
- `ninja-build` / `incremental`, `command-change`, `depfile`: a fixed state filename overwrote user inputs, outputs and depfiles; failed commands retained prior success. State now selects an unused, unreserved filename, and invalidates an edge before executing it. Audited alternate manifests and depfile bindings.
- `ninja-build` / `manifest`, `graph`: path normalization retained trailing slashes and traversal used recursive calls. Canonicalization removes trailing slashes, and iterative topological traversal and scheduling handle deep graphs. Audited CLI targets, ordinary and order-only dependencies, and cycle detection.

## Executed evidence

- `node --check artifact/index.mjs`: passed.
- Executed every `checks[].command` from `repair-checks/manifest.json` via Node's `spawnSync`, with each command's exact argument array and a 30-second timeout. All 25 commands exited 0 and reported `pass` (checks 0000 through 0024).
- Ran a temporary-directory sibling probe using `node --input-type=module`: a rule and edge binding named `constructor` with an output named `.ninja-reconstruction-state.json` built once and remained unchanged on the second invocation; a two-node phony cycle exited 1 with a diagnostic. Both passed.

## Limitations and assumptions

The state filename is selected against manifest paths, expanded depfile paths, and pre-existing files; a future manifest change that claims the selected name can move state to another filename and cause conservative rebuilding. Discovered dependency names are not known until state or depfiles are read. This is an implementation limitation, not an independently verified guarantee. Other excluded features remain as stated in the requirements. The checks above are executed evidence, not a claim of exhaustive acceptance coverage.
