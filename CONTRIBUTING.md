# Contributing

Use Node.js 22.18 or newer, Git, and Python 3 (for testbed probes). From a checkout:

```sh
npm ci
npm run check
```

The root `file:.` development dependency lets the paired runner load this checkout’s
engine from the separate harness package. A separate install in `packages/harness`
can shadow that link. Use a clean checkout to reproduce CI.

The engine has no runtime dependencies. Keep its public API in `src/index.ts`,
engine behavior and unit tests in `src/`, examples in `examples/`, and its own
requirements in `goals/`. Explain behavioral changes in the relevant goal and
harness documentation. Run the smallest relevant checks during development,
then the complete check before proposing a change.

## Testbed changes

`testbed/` is the maintained collection of regenerated programs. Its README
explains listing projects, validating a candidate, and regenerating one through
mnmx. Commit generated source alongside its provenance. Temporary work,
agent responses, and validation run directories are not the maintained source.

Keep independent validation outside the generation inputs. A failed validation
is evidence to fix the generated program or clarify a requirement; do not weaken
a validator simply to obtain a pass. Review contract and validator changes
separately from candidate changes. Keep known failures visible.

## Pull requests

Describe the behavior before and after the change, the checks run, and any
remaining limitations. Keep unrelated formatting and historical evidence out of
the diff. Do not commit credentials, personal configuration, dependency trees,
or generated package output. Retain upstream attribution when copying fixtures
or validation material.

Historical experiments in `docs/testbed/` and `docs/reconstruction/` are preserved
research evidence. Some contain machine-specific paths and known failed runs.
Do not mass-edit their snapshots or hashes to make them look current.

## Release preparation

See [the release guide](docs/release.md). Preparing a package does not publish it;
publishing remains a deliberate maintainer action.
