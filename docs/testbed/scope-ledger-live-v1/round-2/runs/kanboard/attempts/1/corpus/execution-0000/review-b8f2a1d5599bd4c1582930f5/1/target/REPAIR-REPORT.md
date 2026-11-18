# Repair report

## Failure classes and scope

- `kanboard-workflow / authentication`: Basic scheme parsing was case-sensitive, and the dispatch path did not validate the JSON-RPC request object or version. A null body caused an exception before a JSON response; missing or incorrect versions could execute mutations. The shared boundary now accepts the scheme case-insensitively and rejects malformed envelopes before dispatch.
- `kanboard-workflow / projects-columns`: Missing required named arguments were allowed through to method-specific handling, producing a false result instead of an RPC error. Required named parameters for the scoped methods are now checked before dispatch. Optional parameters retain existing defaults.

## Related behavior audited

The common RPC boundary affects all named operations under `kanboard-workflow / authentication`, including user credentials, authentication denial, invalid request objects, invalid parameter containers and mutations. The required-parameter table covers operations under `projects-columns`, `tasks`, `movement`, `status`, and `permissions`; required argument presence is checked before any method can mutate state. Existing domain-level validation and permissions remain in the methods. These are code-audit observations; they do not establish exhaustive behavior for every input.

## Executed evidence

- `node --check artifact/index.mjs`: passed.
- Executed every `checks[].command` from `repair-checks/manifest.json` using Node's `spawnSync`: all five commands exited 0 and reported pass (null request, missing version, lowercase Basic, wrong version, and missing project name). The manifest contains no additional earlier passing checks.
- Ran an inline Node sibling-case script against a fresh server and data directory: passed. It checked array, numeric and empty-object envelopes; array params; missing required column and task fields; denied credentials; mixed-case Basic with admin credentials; and unchanged project, column and task counts after rejected mutations.

## Limitations

The sibling check is focused on the repaired failure classes and is not an exhaustive test of all workflow, persistence, or browser requirements. Independent acceptance remains necessary.
