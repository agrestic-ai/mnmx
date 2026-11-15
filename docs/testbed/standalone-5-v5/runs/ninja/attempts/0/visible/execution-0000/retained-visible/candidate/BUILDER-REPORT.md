Implemented a standalone Node.js ESM build runner with manifest parsing, dependency scheduling, incremental state, depfiles, parallel execution and dry runs. State is stored in the build working directory.

Validation: exercised a small build, no-op rebuild, command change, dependency rebuild, and dry-run behavior with Node. Scope follows the supplied exclusions; advanced Ninja syntax and features are not implemented.
