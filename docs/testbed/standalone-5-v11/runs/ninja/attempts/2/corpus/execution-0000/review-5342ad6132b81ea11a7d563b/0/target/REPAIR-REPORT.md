# Repair report

Failure class: the fixed state filename occupied the same namespace as fixture files and was written after a command, overwriting a declared output. Goal `ninja-build`, entry `incremental`, requires persistent successful state and observable output contents; `manifest` and `graph` permit ordinary relative paths and consumers of generated outputs.

The implementation now selects a numbered state filename after parsing the manifest, excluding all declared outputs and explicit, implicit, and order-only inputs, the selected manifest, and expanded depfile paths. Existing files without the implementation's state envelope are skipped. The state envelope allows subsequent invocations to reuse the selected file. Successful commands and failed-command invalidation use the same selected path.

Related behavior audited: `ninja-build` entries `command-change` (persisted command identity across manifests), `depfile` (depfile paths and stored dependencies), `implicit` and `order-only` (input paths), `incremental` and `failure` (retry after failure), and `dry-run` (no state write). Declared paths are reserved even on unrequested branches. Filename selection does not assume a particular output name.

Executed evidence:

- `node --check artifact/index.mjs`: passed.
- Executed every `checks[].command` in `repair-checks/manifest.json` via Node `spawnSync`: checks 0000–0023 each exited 0 and reported pass, including the collision, depfile, command-change, and failure-retry checks.
- An inline Node fixture pre-created `.rebuild-ninja-state.json` as user data and declared `.rebuild-ninja-state-1.json` as an output; two builds preserved both and did not rerun the output command: passed.

Limitations: state files use a recognizable JSON envelope to distinguish previously generated state from other existing files; an unrelated pre-existing file deliberately containing that envelope could be mistaken for state. Independent acceptance checks were not executed here. The fixture results above are evidence, not a claim about excluded behavior.
