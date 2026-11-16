# Repair report

## Failure classes and scope audit

- `ninja-build` / `manifest`: JavaScript prototype-bearing dictionaries interpreted names such as `__proto__` as inherited properties or prototype mutations. Audited global, edge and rule bindings, rule names, and state keys for the same boundary. Replaced manifest dictionaries and state entries with null-prototype dictionaries and used own-property lookup for state.
- `ninja-build` / `incremental`, `command-change`, and `depfile`: A fixed state filename could overwrite a declared input, output, or depfile. State now uses a manifest-specific name chosen outside all declared inputs, outputs, manifest and depfile paths; existing unrecognized files are preserved and another name is selected. Command identity and discovered dependencies remain persisted in the working directory.
- `ninja-build` / `incremental`, `failure`, and `depfile`: A failed rerun retained the previous successful record even when the failed command changed its output. The previous record is now removed and persisted before the command starts, so command failure or missing/invalid depfile requires a retry. Concurrent edge updates share the in-memory state and are written synchronously.

## Executed checks

- `node --check artifact/index.mjs`: passed.
- `node /tmp/ninja-repair-check.mjs`: six checks passed: global and edge prototype bindings and target names; the old state filename as output, input, and depfile; failed overwrite followed by failure retry and recovery; prototype-like rule, variable, and target names. Each successful build was also invoked unchanged where applicable. The failed-overwrite check exercises the supplied retained regression sequence, using an explicitly older output timestamp instead of a delay.

## Limitations and assumptions

Only the scoped Ninja syntax and features in the requirements are implemented. State selection assumes that a pre-existing file with the tool's state marker and matching manifest identity is its own state. The tests above are executed evidence; they do not establish behavior for every possible manifest or all earlier probes, whose source was not supplied.
