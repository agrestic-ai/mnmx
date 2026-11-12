# Engine finding from validation

The special-key probes prompted a direct check of Agrestic's content hashing. Before the fix, `canonical(JSON.parse('{"__proto__":{"value":1}}'))` returned `{}` and its hash collided with an empty object. An attestation signed for empty content therefore accepted injected own `__proto__` data without a new signature.

`src/hash.ts` now builds the normalized object without a prototype, preserving every own JSON data key. New regression tests exercise nested identity distinctions, reject injected evidence, and accept legitimately signed special-key data. Normal JSON hashes retain their encoding; hashes for previously discarded own `__proto__` data now include it. Such old evidence must be regenerated, not silently reinterpreted. No historical record was rewritten.

The original engine source was reconstructed and verified exactly against an earlier executed run's source manifest, then archived alongside the fixed source in `engine-snapshots/`. Existing evidence retains its original engine identity. Later runs use the fixed implementation. `engine-checks/` contains the successful typecheck, 238-test run, build, and acceptance-reference verification.

## Complete resolved range audit

Review found that loosenings() used partial-bound merge semantics when comparing complete resolved rules. Removing a min or max endpoint, or opening numeric delegation, could be omitted from policy-change review. The comparison now reports both; protected inheritance itself stays closed. Regression tests also verify stale recipient-owner grants fail reload atomically. Full engine validation: 241 tests pass, typecheck and build pass. Source and test evidence are retained under engine-snapshots/after-range-audit*. Consolidated final-pass-1 checks use this engine epoch.
