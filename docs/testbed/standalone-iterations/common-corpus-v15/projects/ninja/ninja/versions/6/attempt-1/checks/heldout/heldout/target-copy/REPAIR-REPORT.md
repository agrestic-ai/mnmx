# Repair report

All scope citations below refer to goal `ninja-build`.

- `manifest`, `incremental`, `command-change`: ordinary JavaScript objects treated special property names as prototype operations or inherited values. Global, rule and edge bindings and loaded build state now use null-prototype dictionaries. Audited expansion and persisted command lookup, including retries after command failure.
- `manifest`, `graph`, `order-only`, `implicit`: path normalization preserved a trailing slash, splitting aliases into different graph nodes. Normalization now removes trailing separators for all target and dependency categories. Audited explicit target resolution, defaults, producers, and dependency lookups.
- `incremental`, `graph`, `depfile`: a producer's maximum sibling output timestamp was propagated to consumers of a different output. Normal edges now compare the specific consumed path; phony aggregates propagate only their own normal dependencies. Audited multi-output paths, phony chains, regenerated missing outputs and order-only dependencies.
- `implicit`, `depfile`, `failure`: a declared missing dependency was incorrectly treated as optional when also listed in the depfile. Validation retains declared provenance, while missing discovered-only dependencies still trigger rebuilds. Audited explicit, implicit, order-only and discovered producer paths.
- `graph`, `failure`, `parallel`, `dry-run`: recursive validation and scheduling overflowed on deep graphs. Iterative depth-first validation creates a topological schedule; promises retain dependency ordering and the existing job limit. Audited cycles, shared producers and failure propagation.

## Executed evidence

- `node --check artifact/index.mjs`: passed.
- Executed every `checks[].command` in `repair-checks/manifest.json` using Node `spawnSync`. Final run: checks 0000 through 0022 each exited 0 and reported `pass`. An earlier run exposed check 0019 still failing; phony timestamp propagation was corrected before the final run.
- Ran an inline Node fixture against `artifact/index.mjs`: inherited-name `constructor` global/edge expansion, a two-node phony cycle with diagnostic, and a missing discovered-only dependency causing a second rebuild all passed.

The retained checks cover failure retry, missing generated outputs, command changes across manifests, phony dirtiness, directory aliases and the 6000-edge chain. The inline fixture is additional executed evidence, not an independent acceptance evaluation. No broader behavior outside the stated requirements and exclusions is assumed. Independent acceptance remains unexecuted here.
