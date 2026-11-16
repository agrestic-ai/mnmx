# Repair report

## Failure classes and scope

- Prototype-bearing JavaScript objects treated `__proto__` as an inherited property instead of a variable or state key. The dictionaries now use null prototypes. Audited global and edge expansion (ninja-build/manifest), command identity and repeated builds (ninja-build/incremental and command-change).
- Path normalization preserved a trailing slash, splitting aliases into different nodes. Normalization now removes trailing separators after canonicalizing relative paths. Audited explicit targets, normal inputs and order-only inputs (ninja-build/manifest, graph and order-only).
- Recursive graph discovery overflowed on long chains. An iterative depth-first traversal validates and orders reachable edges before scheduling; dependency promises are constructed in that order. Audited cycle and missing-input validation, multi-output edges and dependency ordering (ninja-build/graph, failure and parallel).
- Dirtiness did not propagate successful rebuilding of a normal producer, while phony nodes incorrectly propagated order-only changes and evaluated missing outputs per edge rather than per consumed path. Propagation now follows normal dependencies, handles individual phony outputs, and retains timestamp information through phony chains. Audited generated dependencies, multi-output siblings and order-only relationships (ninja-build/incremental, graph, order-only and depfile).
- Discovered depfile entries masked declared missing inputs. Validation distinguishes declared inputs from discovered ones (ninja-build/implicit, depfile and failure).
- A failed command left its previous successful record intact. The record is invalidated and persisted before execution, and restored only after success (ninja-build/incremental, command-change and failure).

## Executed evidence

- `node --check artifact/index.mjs`: passed.
- `node /tmp/ninja-repair-check/check.mjs`: eight fixtures passed, covering prototype names, regenerated older outputs, phony order-only dependencies, absent sibling phony outputs, declared missing implicit dependencies, failure and retry, directory aliases, and 6,000 phony edges.
- `node /tmp/ninja-repair-check/regression.mjs`: seven fixtures passed, covering the previously passing retained behaviors: phony timestamp chains, the named user output/input/depfile, sibling output timestamps, an existing inputless phony, and switching manifests with changed commands. These are independently reconstructed equivalents, not executions of the supplied probe source files.

## Limitations

The full supplied retained probe source files were not executed verbatim; the fixture equivalents above are the executed evidence. The implementation continues to use `.rebuild-state.json` in the build directory for state; a manifest that itself uses that exact path may collide with internal state. Features excluded by the requirements remain unsupported.
