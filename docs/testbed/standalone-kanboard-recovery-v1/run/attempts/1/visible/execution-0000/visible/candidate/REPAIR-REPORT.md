# Repair report

## Failure classes and scope

- `kanboard-workflow` / `tasks`: HTTP chunks were independently converted to strings, corrupting UTF-8 characters split across writes. The body is now assembled as bytes before decoding. This applies to all JSON and form requests.
- `kanboard-workflow` / `authentication`: The JSON-RPC envelope was dispatched without checking its version or object shape, and null caused the error path itself to throw. Request shape, version, method and named-parameter container are now checked before dispatch; malformed JSON and invalid requests return errors without mutation.
- `kanboard-workflow` / `tasks`, `projects-columns`, `permissions`, `movement`: Required named arguments were not checked before mutation. A common pre-dispatch required-argument check now covers all scoped operations, including task removal and status changes, column changes, project membership and user creation. Missing or null required values are rejected before state changes. Optional updateTask fields remain optional, while updateColumn's optional metadata retains its specified reset behavior.

Audited related handlers for required identifiers, access checks before changes, and ordering mutations after validation. This audit is limited to the listed acceptance entries; it does not establish behavior for unspecified methods or every possible value type.

## Executed evidence

- Executed every `checks[].command` from `repair-checks/manifest.json` with `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("child_process"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8"}); console.log(c.file, "exit="+r.status, r.stdout.trim(), r.stderr.trim())}'`. Checks 0000 through 0010 each exited 0 and reported `pass`, including the earlier passing Basic authentication check.
- `node /tmp/kanboard-sibling-check.mjs` passed: invalid envelope shapes and positional/null params, missing required arguments in task/status/movement/membership operations, unchanged task after failures, updateTask preservation, and updateColumn optional metadata reset.

## Limitations

The checks above do not exhaust all JSON value types or all workflows, and no claim of independent acceptance is made. Required argument validation checks presence and null, not detailed upstream type or domain validation.
