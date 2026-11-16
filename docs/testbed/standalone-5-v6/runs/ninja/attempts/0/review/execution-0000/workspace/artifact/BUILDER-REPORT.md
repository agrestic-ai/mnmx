Implemented a standalone Node ESM build runner with manifest parsing, graph validation, incremental command state, depfiles, parallel execution, and dry runs. State is stored in the build directory as .ninja-rebuild-state.json.

Verification: checked JavaScript syntax and exercised a two-output parallel build followed by a no-op invocation with a phony default target.

Limitations: Implements the scoped manifest and simple Make depfile syntax in the requirements; excluded Ninja features and full escaping are not supported.
