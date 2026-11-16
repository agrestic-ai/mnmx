# Repair report

The failure class was loss of the always-dirty signal at an intermediate phony edge. In `ninja-build/graph`, absent inputless phony outputs force consumers; in `ninja-build/incremental`, this must propagate to affected downstream edges while independent edges remain clean. The previous implementation tracked the condition only on the immediate edge.

The implementation now tracks forcing per output and propagates it through explicit and implicit phony inputs. This preserves the distinction between present and absent outputs of a multi-output phony edge. The audit also covered `ninja-build/order-only` (order-only edges must not propagate dirtiness), `ninja-build/implicit` (implicit inputs do propagate it), `ninja-build/graph` (deep aliases and multi-output edges), and `ninja-build/incremental` and `ninja-build/failure` (no-op and retry after failure). Existing timestamp and successful-state handling remains in place.

Executed evidence:

- Executed every `checks[].command` from `repair-checks/manifest.json` using Node `spawnSync` with a 30-second per-check timeout. All 23 commands exited 0 and reported `pass`, including the formerly failing transitive phony check and all retained checks.
- Executed a separate Node-created temporary fixture with `node artifact/index.mjs -j 2` twice: an implicit phony chain from an absent output ran twice; an order-only chain and a consumer of a present sibling output ran once each. Passed. The actual CLI was invoked by absolute path with the temporary fixture as cwd.

These are executed checks, not proof of every graph combination. No additional unresolved repair-specific limitations were identified; the exclusions in the requirements remain outside scope.
