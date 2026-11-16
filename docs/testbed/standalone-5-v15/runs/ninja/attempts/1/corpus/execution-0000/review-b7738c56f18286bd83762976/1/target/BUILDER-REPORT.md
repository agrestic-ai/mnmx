Implemented a standalone Node ESM build runner with manifest parsing, dependency scheduling, persistent command and depfile state, incremental checks, and dry runs. Uses a JSON state file in the working directory.

Validation: exercised an initial parallel build and an incremental dry run with a local dependency fixture. Scope follows the supplied exclusions; Ninja-specific escaping, dynamic dependency databases, and other excluded features are not implemented.
