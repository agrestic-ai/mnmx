# Kanboard scoped reconstruction
Implement from these requirements alone, using any architecture. Start with `node index.mjs --port PORT --data DIRECTORY`, listening on 127.0.0.1. Install dependencies before completion; the check runner only starts the service. Preserve state in DIRECTORY, never depend on preseeded state. Graceful SIGTERM must stop listening and persist changes. Standard dependencies are allowed; do not use Kanboard source, package, hosted service or an original-project wrapper.

The acceptance entries in goals.json define the complete required scope. Numbers in returned objects may be JSON numbers or decimal strings (as in PHP/SQLite). JSON-RPC requests use `{ "jsonrpc":"2.0", "id":1, "method":"createProject", "params":{"name":"Example"}}`. Implement boolean mutation results and public field/method spelling. Fields beyond this scope may be omitted. The browser and API share the same database.

Not required: plugins, mail, LDAP/OAuth, attachments, subtasks, comments, swimlane management, analytics, cron, translations, full Kanboard visual styling, or every upstream API method. Default swimlane id returned by getTask is accepted and used when moving tasks.

The task-order contract intentionally uses one stable order regardless of active status. This clarifies the earlier contiguous-order requirement and prefers consistency over reproducing known mixed-status defects in upstream Kanboard. Closed tasks remain in the stored order but are hidden from the active board view.
