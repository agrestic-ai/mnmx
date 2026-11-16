# Repair report

## Failure classes and scope

- `kanboard-workflow/authentication`: Basic scheme matching was case-sensitive, and malformed JSON values could cause the error handler itself to throw. Scheme parsing is now case-insensitive and request shape is checked before dispatch; error responses safely handle null requests.
- `kanboard-workflow/tasks`: Per-chunk UTF-8 conversion corrupted characters spanning chunks. Request bodies now use Node's streaming UTF-8 decoder, also covering browser form bodies.
- `kanboard-workflow/tasks`, `projects-columns`, `permissions`, and `movement`: Required named arguments were not checked centrally before invoking mutations, allowing missing fields to return false or alter state. Dispatch now validates required arguments for all scoped API methods before invocation. Optional arguments remain optional, including partial task updates and column metadata defaults.

Audited related operations against the signatures in these entries: project and column reads and mutations, task reads, updates, status and removal, user creation and membership, and movement. Required-field checks occur before any operation or persistence, so missing arguments cannot partially modify state. The authentication entry also covers invalid request shapes and named parameter containers. This audit does not assert behavior for argument types or values beyond the stated scope.

## Executed evidence

- `node --check artifact/index.mjs`: passed.
- Executed every `checks[].command` from `repair-checks/manifest.json` using Node `spawnSync` in manifest order. Checks 0000 through 0010 all exited 0 and reported `pass`, including the previously passing 0003 check.
- Executed a standalone Node sibling check against a fresh server: mixed-case Basic scheme, null/scalar/array requests, array params, omitted optional column metadata reset, omitted task update id without mutation, and omitted movement swimlane without movement all passed. Command was `node --input-type=module` with an inline script using HTTP requests and `node:assert/strict`.

## Limitations

The checks above are local evidence, not independent acceptance. The sibling check does not exhaust all possible malformed values, concurrent requests, or persistence scenarios; those were not newly modified by this repair.
