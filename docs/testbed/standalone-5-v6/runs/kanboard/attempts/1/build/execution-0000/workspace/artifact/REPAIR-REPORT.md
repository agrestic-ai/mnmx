# Repair report

Failure classes and scope (all goal `kanboard-workflow`):

- `authentication`: HTTP authentication scheme matching was case-sensitive; JSON-RPC version was not validated before dispatch. Basic scheme matching is now case-insensitive and malformed protocol envelopes are rejected before invoking any operation.
- `tasks`: UTF-8 was decoded separately per HTTP chunk, corrupting split multibyte characters. The body is now accumulated as bytes and decoded once.
- `projects-columns`, `tasks`, `movement`, `permissions`: required named arguments were not checked before operations mutated state. Dispatch now checks required parameters for every scoped operation before execution. Optional parameters retain their existing defaults, including updateColumn metadata resets and updateTask partial updates.

Related audit: `authentication` covers both application and user credentials and all RPC envelopes; `projects-columns` covers required identifiers, titles, name and position; `tasks` covers task creation and task identifiers; `movement` covers all five movement arguments; `permissions` covers user and membership arguments. Validation occurs before mutations, so missing arguments cannot partially modify stored objects. Existing authorization checks remain in place. This audit concerns presence of required arguments; comprehensive type and value validation beyond the stated scope is not established.

Executed evidence:

- `node --check artifact/index.mjs`: passed.
- `node /tmp/kb-unit-check.mjs`: passed direct checks for lowercase Basic, missing required arguments and unchanged project/column state, Unicode title storage, successful movement, status transitions, and updateColumn preservation after rejection.
- `node /tmp/kanboard-repair-check.mjs`: HTTP integration attempt could not run. A direct server start (`node artifact/index.mjs --port 19876 --data /tmp/kb-debug`) failed with `listen EPERM` on 127.0.0.1 in this environment. Consequently split-write transport, protocol rejection over HTTP, browser, persistence restart, and prior retained checks were not executed here. The supplied feedback contains no runnable retained check commands. These behaviors are not claimed as verified by the direct checks.
