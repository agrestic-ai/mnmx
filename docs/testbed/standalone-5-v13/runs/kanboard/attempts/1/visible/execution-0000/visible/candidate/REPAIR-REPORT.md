# Repair report

The supplied failures had three shared causes: case-sensitive parsing of the Basic authentication scheme; dispatch without validating JSON-RPC envelopes, batches, or parse errors; and missing required named-parameter validation before mutation. These affected `kanboard-workflow` / `authentication`, `projects-columns`, `tasks`, `movement`, and `permissions` respectively. Validation now precedes dispatch, so missing parameters and invalid versions do not change state. Batch members are dispatched independently, malformed JSON receives -32700, and Basic scheme matching is case-insensitive.

Related scope audited: `kanboard-workflow` / `projects-columns` required identifiers, titles and positions, including updateColumn's optional metadata defaults; `tasks` required creation inputs and updateTask's optional fields; `movement` all five required inputs and unchanged location on rejection; `permissions` user and membership inputs; `authentication` named parameters, invalid requests, null requests, authentication, batch requests, and split UTF-8 transport. Required fields for the scoped methods are checked centrally; optional fields retain their existing behavior.

Executed evidence:

- `node --check artifact/index.mjs`: passed.
- Executed every command array in `repair-checks/manifest.json` using Node's `spawnSync`: all 15 exited 0 and reported pass (0000 through 0014), including all previously passing checks.
- `node /tmp/kanboard-sibling-check.mjs`: passed. Checked mixed-case Basic, missing project on task creation, missing password on user creation, missing swimlane on movement with unchanged location, partial task update preserving description, and column optional metadata reset.

Limitations: The checks above establish the exercised behavior, not exhaustive coverage of every input or persistence and browser path. No claim is made that untested edge cases match the original implementation.
