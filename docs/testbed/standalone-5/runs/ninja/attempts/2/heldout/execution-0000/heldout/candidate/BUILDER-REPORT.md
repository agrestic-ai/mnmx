Implemented a self-contained Node ESM build runner with manifest parsing, dependency scheduling, incremental command and depfile tracking, parallel execution, and dry runs. State is stored in the build directory.

Verification: checked syntax and exercised a two-edge build, a no-op second build, and a no-op dry run with a temporary manifest. Supported syntax is the scoped subset in the requirements; excluded Ninja features are not implemented.

Repair verification: checked syntax and exercised a depfile dependency with a producer, a no-op rebuild, rejection of an existing unknown target, normalized `./out` graph references, and dry-run behavior. Depfiles remain limited to the simple Make-style paths described in the requirements.

Repair attempt 2: recorded discovered dependency modification times after successful commands so subsequent changes trigger rebuilding, corrected unbraced variable expansion before filename suffixes, and reject rootless build graphs. Verified syntax, variable suffix expansion, no-op rebuilds, rootless cycle failure, depfile header changes, and dry-run no-op behavior using temporary fixtures.
