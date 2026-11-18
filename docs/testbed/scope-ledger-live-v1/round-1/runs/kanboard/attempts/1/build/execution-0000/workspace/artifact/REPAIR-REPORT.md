# Repair report

## Failure classes and scope

- `kanboard-workflow` / `authentication`: HTTP authentication scheme parsing was case-sensitive. JSON-RPC dispatch also accepted an explicitly incorrect protocol version, allowing mutations before envelope validation. The boundary now accepts Basic case-insensitively and validates the single-request envelope and named-parameter shape before dispatch.
- `kanboard-workflow` / `projects-columns`: Required named arguments were not validated before mutation. A method signature table now checks the required arguments of the scoped operations before their handlers execute. Optional fields retain their existing defaults or update behavior.

## Related audit

The argument table covers the named operations in `kanboard-workflow` / `projects-columns`, `tasks`, `movement`, `status`, and `permissions`. Authentication and envelope validation apply to all API operations (`authentication`). The existing authorization checks occur before task mutations (`permissions`); the column and task handlers use the same pre-dispatch argument validation. Presence checks do not impose additional value restrictions. This audit is based on code inspection; it is not a claim that every operation was independently exercised.

## Executed checks

- `node --check artifact/index.mjs`: passed.
- Executed every command in `repair-checks/manifest.json` via `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("node:child_process"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8"}); console.log(c.id, "exit",r.status, r.stdout.trim(),r.stderr.trim())}'`: all three exited 0 and reported pass (lowercase Basic, wrong version, missing project name). The manifest contains no earlier passing checks.
- `node /tmp/kanboard-sibling-check.mjs`: passed. This independently exercised mixed-case application and member credentials, invalid credentials, missing column and task arguments, a wrong-version task mutation, and unchanged state after rejected calls.

## Limitations

The sibling check covers representative boundaries rather than every argument combination or full persistence and browser workflow. Independent acceptance checks remain necessary.
