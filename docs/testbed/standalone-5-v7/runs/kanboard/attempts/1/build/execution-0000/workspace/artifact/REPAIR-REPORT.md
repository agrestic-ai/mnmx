# Repair report

## Failure classes and scope

- `kanboard-workflow/authentication`: HTTP authentication schemes were compared case-sensitively, and the JSON-RPC version was not validated before dispatch. Basic scheme matching now ignores case and invalid protocol envelopes are rejected before any call or save.
- `kanboard-workflow/tasks`: Each HTTP chunk was independently decoded as UTF-8, corrupting characters split between chunks. The complete body is now assembled as bytes before decoding. This also applies to browser form bodies (`kanboard-workflow/browser`).
- `kanboard-workflow/projects-columns`, `tasks`, `movement`, and `permissions`: Required named parameters were not checked before dispatch, allowing missing values to modify state. Required arguments for all scoped API signatures are checked centrally before the operation. Optional arguments retain their existing defaults, including updateColumn metadata and updateTask's partial update behavior. Invalid parameter containers are rejected.

## Related behavior audited

Reviewed the required and optional parameters for the public operations in `kanboard-workflow/authentication`, `projects-columns`, `tasks`, `movement`, `status`, and `permissions`. Validation occurs before IDs are allocated, metadata is assigned, or order is changed. Existing permission checks still occur before mutations. Persistence and browser paths were left otherwise unchanged (`kanboard-workflow/persistence`, `browser`). No additional requirements were inferred.

## Executed evidence

- `node --check artifact/index.mjs` — passed.
- `node /tmp/kb-repair-check.mjs` — passed: lowercase Basic authentication; invalid protocol and missing required fields; unchanged projects, columns, task list and task position following rejected requests; valid column updates and moves; and a UTF-8 character split across HTTP writes.

The supplied retained probes were provided as inline source, not as workspace files; they were not executed individually. The independent check above covers their reported failure classes and representative sibling cases, but is not evidence that every earlier passing probe was rerun. No held-out checks were inspected.
