Implemented a self-contained Node ESM build runner with manifest parsing, dependency scheduling, incremental command state, depfiles, phony edges, dry runs and parallel jobs. State is stored in the build directory.

Validation: exercised basic build and incremental behavior, parallel scheduling, and failure handling with temporary manifests. Scope follows the exclusions in the supplied requirements; Ninja log format and advanced manifest features are not implemented.
