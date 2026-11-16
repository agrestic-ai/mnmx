# Repair report

## Failure classes and scope

- `kanboard-workflow` / `tasks`: HTTP chunks were converted to strings separately, corrupting UTF-8 characters split across writes. Buffering bytes before decoding fixes all request bodies, including browser forms.
- `kanboard-workflow` / `authentication`: JSON-RPC envelopes were dispatched without checking their version or shape, and null caused an exception outside the RPC error handler. Envelope and named-params shape validation now occurs before dispatch, with JSON-RPC errors and null IDs for non-objects.
- `kanboard-workflow` / `projects-columns`, `tasks`, `movement`, and `permissions`: Missing required named arguments reached mutation code, sometimes allocating IDs or changing state. A shared required-parameter table checks documented method signatures before execution. Optional defaults remain optional, including updateColumn's reset behavior and updateTask's partial updates.

Related operations audited: all documented project and column reads and mutations, task reads, updates, removal and status operations, task movement, user creation and membership. Required arguments are checked before any mutation; permission checks remain in the operation handlers. Invalid envelopes and parameters do not dispatch. This audit concerns omission and request shape; it does not assert additional input type or value rules beyond the supplied scope.

## Executed evidence

- `node --check artifact/index.mjs`: passed.
- Executed every command array in `repair-checks/manifest.json` using Node `spawnSync`; checks 0000 through 0011 all exited 0 and reported `pass`, including the earlier passing Basic authentication check.
- `node /tmp/kanboard-sibling-check.mjs`: passed. It exercised omitted password, membership user ID, task ID, project ID, movement swimlane, and column project ID; malformed parameter containers and protocol version; unchanged task/column state after errors; and updateColumn optional metadata resets.

## Limitations

The supplied checks and sibling cases are finite; they do not independently prove every documented workflow or all possible invalid values. No additional value-validation requirements were assumed.
