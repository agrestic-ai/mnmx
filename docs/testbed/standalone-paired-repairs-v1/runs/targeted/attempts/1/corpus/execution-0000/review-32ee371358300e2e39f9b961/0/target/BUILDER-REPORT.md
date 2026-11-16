Implemented a standalone Node.js ESM build runner with manifest parsing, dependency scheduling, incremental state, depfiles, parallel execution and dry runs. State is stored in the build working directory.

Validation: exercised a small build, no-op rebuild, command change, dependency rebuild, and dry-run behavior with Node. Scope follows the supplied exclusions; advanced Ninja syntax and features are not implemented.

Repair validation: six focused CLI checks passed, covering prototype-named variables and outputs, a declared output matching the default state filename, existing phony output timestamps, explicit/implicit/order-only inputs, and an absent inputless phony dependency. Each incremental check included a repeat invocation where applicable.

Latest repair: state storage avoids declared manifest paths and unrelated existing files, and missing declared inputs remain errors even when also listed by a depfile. Rechecked both reported cases and the retained existing-phony timestamp case; all passed.

Latest repair: normalized trailing directory separators and reserved expanded depfile paths when choosing state storage. Verified both reported scenarios across repeated invocations.
