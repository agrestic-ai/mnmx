Implemented a standalone Node.js ESM build CLI with graph validation, parallel execution, incremental state, phony edges, depfiles, target selection and dry runs. State is stored in the working directory.

Validation: checked syntax and exercised an initial parallel build, dependency ordering, output contents, and an incremental no-op using a temporary fixture.

Limitations: only the manifest syntax and features described in the requirements are supported; advanced Ninja features and full escaping are excluded.
