# Repair report

The failure class was unconditional response serialization after dispatch: an absent request ID was converted to null, so authenticated notifications received response envelopes. Scope: `kanboard-workflow` / `authentication` requires JSON-RPC 2.0. The dispatcher now distinguishes an absent ID from an explicit null ID, executes notifications without returning success or method-error envelopes, and filters notification entries from batches. An all-notification batch returns an empty body. Invalid request envelopes and authentication failures retain their error responses.

Related behavior audited: `kanboard-workflow` / `authentication` covers valid calls, invalid envelopes, authentication, and named parameters; `kanboard-workflow` / `projects-columns` covers mutation via createProject and resulting project state. A notification with invalid required parameters is rejected before mutation. The same dispatcher is shared by the other scoped API methods. The checks exercise representative calls, not every method or input combination.

Executed evidence:

- `node --check artifact/index.mjs`: passed.
- `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("child_process"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8",timeout:20000}); console.log(c.file, "exit="+r.status, r.stdout.trim(), r.stderr.trim(), r.error?.message||"")}'`: executed every manifest command exactly as listed. Checks 0000 through 0015 all exited 0 and reported pass.
- `node /tmp/kanboard-notification-sibling.mjs`: passed. Tested notification mutation and persisted state visible to later calls, missing required parameters without mutation, unknown method, explicit null ID, all-notification batch, and mixed batch containing a mutation, ordinary request, and invalid envelope.

Limitations: These checks do not exhaustively validate all methods, authorization combinations, persistence after restart, or browser flows. Existing behavior outside the notification repair was not independently reimplemented or exhaustively revalidated.
