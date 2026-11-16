# Repair report

## Failure class and scope

`ninja-build` / `command-change`: Successful command history was partitioned by manifest filename, so returning to an earlier manifest compared against a stale command rather than the last command that built the output. State is now shared across manifests in the working directory and remains keyed by normalized output.

Audited related behavior: `ninja-build` / `manifest` selects a manifest with `-f`; `command-change` compares expanded commands and ignores descriptions; `incremental` retains successful state and invalidates it before execution; `failure` requires unsuccessful commands to cause failure; `depfile` stores discovered dependencies alongside the successful command. The existing state-path collision avoidance remains in place. State is removed before a command runs, including when a different manifest initiated the previous build.

## Executed checks

- `node --check artifact/index.mjs`: passed.
- `node /tmp/ninja-repair2.mjs`: passed manifest alpha/beta/alpha switching, description-only change and no-op, the retained failed-overwrite/retry/recovery sequence, and failed command from another manifest followed by recovery.

## Limitations and assumptions

The implementation covers the scoped requirements, not excluded Ninja features. State filename selection avoids paths declared by the currently selected manifest; manifests that themselves declare different candidate state filenames could select different state files. The checks above are executed evidence, not exhaustive proof of all graph and filesystem cases.
