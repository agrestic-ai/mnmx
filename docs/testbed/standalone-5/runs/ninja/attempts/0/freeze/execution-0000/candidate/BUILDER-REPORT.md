Implemented a self-contained Node ESM build runner with manifest parsing, dependency scheduling, incremental command and depfile tracking, parallel execution, and dry runs. State is stored in the build directory.

Verification: checked syntax and exercised a two-edge build, a no-op second build, and a no-op dry run with a temporary manifest. Supported syntax is the scoped subset in the requirements; excluded Ninja features are not implemented.
