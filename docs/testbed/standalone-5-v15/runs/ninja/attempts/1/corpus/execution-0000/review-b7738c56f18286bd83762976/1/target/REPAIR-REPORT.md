# Repair report

Failure classes and audited scope (goal `ninja-build`):

- `manifest`, `incremental`, `command-change`: inherited JavaScript object keys corrupted variable and output identities. Variables and persisted records now use null-prototype dictionaries; audited rule, global, edge and output names and command identity.
- `incremental`, `depfile`: the fixed state filename overwrote user inputs, outputs and depfiles. State now selects an available owned cache file, excluding declared paths and expanded depfiles; audited preservation of user files and no-op persistence. A manifest that later claims the current cache path selects a different cache and may conservatively rebuild edges.
- `incremental`, `order-only`, `graph`, `depfile`: edge-wide timestamps and dirty flags conflated sibling outputs, normal inputs and order-only inputs, and successful producer execution was not propagated. Results now track the consumed path and propagate rebuilt normal and discovered dependencies through phony nodes, excluding order-only dependencies. Audited missing outputs, inputless phony targets, multiple outputs and depfile producers.
- `incremental`, `failure`: prior successful state survived a failed retry. The record is invalidated before running and restored only after successful command and depfile processing. Audited repeated failures and recovery.
- `manifest`, `graph`, `failure`: trailing slashes were not canonicalized and recursive traversal exhausted the stack. Paths now normalize trailing separators and graph validation and scheduling use iterative topological traversal. Audited explicit targets, dependency aliases, cycles and shared producers.

Executed evidence: the command below executed every `checks[].command` from `repair-checks/manifest.json`; all 27 returned exit 0 and reported `pass` (0000 through 0026).

```
node -e 'const {spawnSync}=require("child_process");const m=require("./repair-checks/manifest.json");for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8",timeout:30000});console.log(c.file, r.status, (r.stdout||r.stderr).trim())}'
```

An additional Node fixture tested an existing cache-name user file, `constructor` variable, trailing-slash default alias, unchanged rebuild and two consecutive failed command retries; it passed. These are executed observations, not independent acceptance results. The scoped exclusions in the requirements remain applicable; no claim is made about untested filesystem races or concurrent separate CLI invocations.
