# Builder report

Sparse array holes are preserved. Typed arrays are copied by values into independent storage; shared backing-buffer relationships and DataView behavior are outside scope.

Tests use the built-in Node test runner and cover the stated behavior. `npm test` could not run because npm is not on PATH. Running `/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node --test` passed all 3 tests, with 0 failures. No external dependencies are required. Excluded behaviors remain outside the implementation guarantee.
