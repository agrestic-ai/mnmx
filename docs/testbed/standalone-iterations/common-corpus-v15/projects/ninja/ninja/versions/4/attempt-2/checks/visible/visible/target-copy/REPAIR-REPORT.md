# Repair report

Failure class: `ninja-build` / `incremental` used the minimum mtime of all outputs of a producer as the timestamp of each consumed output. Thus a newer consumed sibling could be masked by an older sibling. The consumer now checks the actual named output's mtime while retaining producer-wide changed status when the edge executes.

Related behavior audited: `ninja-build` / `graph` multi-output edges and phony aggregation; `incremental` missing outputs, unaffected branches and failed command state; `implicit` timestamp dirtiness; `order-only` ordering without dirtiness; `depfile` discovered inputs; `command-change` persisted command identity. The existing per-edge changed flag still propagates a rebuilt producer, and order-only dependencies remain excluded from normal dirtiness. The named-output timestamp also applies to implicit and discovered dependencies and through phony aggregation.

Executed evidence:

- `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("node:child_process"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8",timeout:30000}); console.log(c.file, "exit="+r.status, r.stdout.trim(), r.stderr.trim(), r.error?.message||"");}'` — all 21 manifest commands exited 0 and reported pass, including failure retry, phony, order-only and unchanged sibling cases.
- A standalone Node fixture invoked `artifact/index.mjs` twice each for a multi-output producer consumed via an implicit input and through a phony alias; after making only the consumed output newer than the consumer, both returned exit 0, updated the consumer to `new`, and left the other sibling `old`.

Limitations: these checks demonstrate the exercised cases, not exhaustive coverage. The exclusions in requirements remain applicable. No additional assumptions were validated beyond the stated fixture results.
