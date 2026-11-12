# Pre-freeze scope audit

Completed before cohort.json was written and before live Terra dispatch.

The goal/spec authors used pinned or content-pinned official upstream evidence, then authored intentionally scoped functional adaptations. A separate Sol specification agent inspected the other four bundles and their trusted probes without any candidate implementation available.

Corrections made before freeze:
- Queue heldout terminal-attempt assertion changed from 2 to 3 to match its three attempts and maxAttempts=3.
- Parser root contract explicitly requires a plain object; nested arrays remain supported.
- Parser probes normalize object prototypes for comparison, preserving the contract's freedom to return null-prototype objects.
- Queue/build/parser/service heldout cases were expanded from mostly changed constants into distinct stateful compositions and grammar boundaries. Task-app heldout already used distinct workflows.

Each project has ten visible and ten heldout IDs. Both splits map to every acceptance entry. All runners were syntax-checked and executed against missing or malformed candidates, producing complete failure rows with exit zero. This validates harness failure reporting, not positive semantic correctness of a reference implementation. No reference implementation for the adapted API exists; upstream packages are not falsely reported as passing benchmark baselines.

Frozen specification errors discovered after dispatch must be reported as evaluator errors; they must not be silently changed in this series. Scope reviews and additional probes may diagnose such errors without altering fixed goals or registered checks.
