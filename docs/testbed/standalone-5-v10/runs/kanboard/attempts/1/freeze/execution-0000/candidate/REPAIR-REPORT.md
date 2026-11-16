# Repair report

## Failure classes and scope

- `kanboard-workflow / authentication`: Basic authentication scheme matching was case sensitive; request dispatch also accepted invalid protocol versions and dereferenced a null request. Authentication now matches the scheme case insensitively and dispatch validates the request envelope before invoking a method.
- `kanboard-workflow / tasks`, `projects-columns`, `permissions`, and `movement`: dispatch did not validate required named parameters before calling mutations. Missing fields could create incomplete records, overwrite metadata, or reorder objects. A shared signature table now checks the required parameters of scoped public methods before any mutation. Optional updateTask fields remain optional; updateColumn still resets omitted optional metadata.
- Related reads, task status and membership operations were audited against the required signatures in `kanboard-workflow / authentication`, `tasks`, `projects-columns`, `movement`, `status`, and `permissions`. The checks run before dispatch and persistence, so rejected missing parameters do not modify state. This is an implementation conclusion; not every possible invalid value was independently tested.

## Executed evidence

- `node --check artifact/index.mjs`: passed.
- Executed every command array in `repair-checks/manifest.json` using Node `spawnSync`: all 11 returned exit code 0 and reported `pass`, including the previously passing split UTF-8 transport check.
- `node /tmp/kb-sibling-check.mjs`: passed. Exercised mixed-case Basic, missing project/password/membership/swimlane parameters, malformed non-object envelopes, protocol rejection with unchanged project count, partial task update preservation, and column optional metadata resets.

## Limitations

Validation covers required parameter presence and null values, not a comprehensive type or range schema. Independent acceptance checks were not run here.
