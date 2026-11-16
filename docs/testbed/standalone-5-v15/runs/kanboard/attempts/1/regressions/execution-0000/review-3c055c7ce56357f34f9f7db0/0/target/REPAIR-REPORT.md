# Repair report

## Failure classes and scope

- `kanboard-workflow / authentication`: the HTTP Basic scheme comparison was case-sensitive, request parsing discarded JSON-RPC structure and numeric ID precision, and omitted params, batches, notifications, parse errors, and invalid envelopes were not handled. The endpoint now validates envelopes before dispatch, supports optional named params and batches, distinguishes parse errors, suppresses notification responses, retains the original numeric ID token, and accepts case-insensitive Basic schemes while still requiring the scheme.
- `kanboard-workflow / tasks`: decoding byte chunks separately corrupted split UTF-8 characters. The shared body reader now joins bytes before decoding, also covering browser form input.
- `kanboard-workflow / tasks`, `projects-columns`, `movement`, and `permissions`: missing required named arguments reached operations and could mutate state. A shared required-argument check runs before dispatch, covering the other scoped methods with required parameters as well. Optional fields retain their existing defaults or partial-update behavior. Invalid version and invalid params are rejected before mutations.

## Audit and evidence

Read the complete requirements and exclusions, then audited the required arguments of scoped read and mutation methods, column optional metadata defaults, movement arguments, task partial updates, authentication and state after rejection. This audit is an inspection, not a claim that every possible malformed input was independently tested.

Executed every `checks[].command` in `repair-checks/manifest.json` with `node -e` and `spawnSync`, in manifest order. All 18 commands exited 0 and reported `pass`: checks 0000–0017, including the previously passing 0013. The commands used the exact executable and arguments in the manifest.

Also executed an inline Node sibling check against a fresh service: mixed-case Basic, missing password and project ID, a move missing swimlane ID with unchanged task position, updateColumn optional defaults, mixed batch with notification and invalid member, and notification-only batch. Result: `sibling checks: pass`. `node --check artifact/index.mjs` passed.

## Limitations

Exact numeric ID token preservation uses the runtime's `JSON.parse` source context and `JSON.rawJSON`; it was verified with the Node executable specified in the manifest. Older Node runtimes lacking those features cannot preserve integers outside the safe numeric range. The executed checks are diagnostic and do not replace independent acceptance testing.
