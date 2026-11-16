# Repair report

The cited scope below is goal `kanboard-workflow`.

- `authentication`: HTTP Basic scheme matching was case-sensitive; request dispatch assumed a single non-null object, ignored protocol version and always emitted a response. The dispatcher now validates request shape and version, processes batches and notifications, and accepts case-insensitive Basic schemes while requiring the scheme. Parse errors remain handled. Audited null and primitive bodies, empty and mixed batches, explicit null IDs, notifications, malformed JSON and missing schemes.
- `tasks`, `projects-columns`, `permissions`, `movement`: dispatch did not enforce required named arguments before mutation. A centralized required-parameter check now rejects missing or null mandatory arguments before invoking operations. Audited all scoped operations' mandatory identifiers and arguments, optional task updates and optional column metadata, plus task and column state after rejected changes. Optional updateColumn metadata still resets to its documented defaults.
- `status` and `persistence`: the validation boundary is shared with status mutations and does not change ordering or persistence logic. These paths were audited in code; their complete workflows were not independently re-executed here.

Executed evidence:

- `node --check artifact/index.mjs`: passed.
- Executed every `checks[].command` from `repair-checks/manifest.json` via `node -e 'const {spawnSync}=require("child_process"),m=require("./repair-checks/manifest.json"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8",timeout:20000}); console.log(c.file, r.status, r.stdout.trim(), r.stderr.trim())}'`: checks 0000 through 0015 all exited 0 and reported pass, including all earlier passing checks.
- `node /tmp/kanboard-sibling-check.mjs`: passed. This exercised missing project, password, swimlane and update identifiers, null column title, unchanged task/columns after rejection, mixed notification and explicit-null-ID batch, notification-only and empty batches, primitive request body, and mixed-case Basic scheme.

The sibling checks are local diagnostics, not independent acceptance evidence. No claim is made that every possible parameter type or full browser, permission, persistence and mixed-status workflow was retested during this repair.
