# Repair report

The failure classes were case-sensitive parsing of the HTTP Basic authentication scheme and missing validation before RPC dispatch. The latter allowed invalid protocol versions and omitted required arguments to reach mutating operations, changing state before an error could be returned.

Scope audited against `kanboard-workflow`:
- `authentication`: authentication scheme casing, JSON-RPC version, request object and named-parameter shape. Authentication remains required before dispatch.
- `projects-columns`: required project and column identifiers, names, titles and position; rejected updates and reorderings must leave metadata and order intact. Optional column metadata still resets on update.
- `tasks`: required title, project and task identifiers, while updateTask continues to preserve omitted fields; rejected creation must not add a task.
- `movement`: all specified move arguments are required before changing location or order.
- `permissions`: required user credentials and membership identifiers are checked before mutation; existing access checks remain in place.
- `status`: task identifiers are required and an invalid protocol version cannot change task status.

The dispatcher now checks the request shape and required argument presence before calling a handler. Basic scheme matching is case insensitive. This is presence validation; it does not claim comprehensive type or semantic validation beyond the supplied scope.

Executed evidence:
- `node --check artifact/index.mjs`: passed.
- Executed every `checks[].command` from `repair-checks/manifest.json` using `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("node:child_process"); for (const c of m.checks) { const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8"}); console.log(c.file, "exit="+r.status, r.stdout.trim(), r.stderr.trim()); }'`. All eleven commands exited 0 and reported `pass`, including the two previously passing checks.
- `node /tmp/kb-sibling-check.mjs`: passed. It exercised mixed-case Basic, missing project/user password/update ID/move swimlane arguments, rejection of a wrong-version status mutation, preservation of task fields and status, and column optional metadata reset.

Unresolved limitations: the sibling check is an additional local probe, not independent acceptance evidence. It did not exhaust all input types, permissions, persistence, or browser behavior; those areas retain the existing implementation.
