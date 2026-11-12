# Reconstruction judgment: klona, iteration 3

Behavior: all 10 stable cases and all 3 unchanged independent extra cases pass. Re-extracted original snapshot passes all 10 stable and all 3 independent extra cases through the preserved adapter. No failure required reproduction; the entire extra suite was run twice (extra-confirmation.json) with the same passing statuses. No requirements were refined.

Same-ID movement: all 13 case IDs remain pass from iteration 2 to iteration 3. See same-id-movement.json for every ID. 

Source and quality observations (separate from behavioral verdict): The implementation dispatches explicitly over required built-in container types, copies RegExp.lastIndex, allocates arrays at original length, and defines own enumerable properties safely. Typed views allocate independent copies. No unsupported graph-preservation claim is inferred. The provided node --test suite exited 0; its output is recorded in builder-tests.log. These observations do not claim equivalence outside the declared scope.

Identity: README.md and goals.json are byte-identical to iteration 2, as is the acceptance suite. Every frozen file hash matches artifact.json after all probe and builder-test execution; the archive SHA-256 also matches artifact.json. Exact evaluator, fixed probe, extra probe, extra-case, and adapter copies are preserved, with SHA-256 digests. The evaluator/probes.mjs runner was also executed directly against frozen and logged. reproduce.sh resolves all paths relative to its own location, re-extracts the archived baseline, and reruns both suites. Frozen artifacts and engine were not modified.
