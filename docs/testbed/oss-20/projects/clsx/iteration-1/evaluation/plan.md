# Independent pre-inspection plan

Prepared from frozen-input goals/README and acceptance cases before opening frozen implementation or builder report.

Requirement: Construct class strings recursively from strings, nonzero numbers, nested arrays and enumerable string object keys with truthy values. Preserve traversal order and duplicates; separate retained terms by one added space; preserve whitespace inside strings. Discard falsy values and standalone booleans/functions. Do not mutate inputs.

Run all ten stable assertions, preserving their source and semantics. Re-extract the original snapshot and repeat through original-adapter.mjs. Add these independent requirement-derived edges: nonfinite, nested-falsy, numeric-keys. Review failures twice and classify goals versus baseline behavior; do not require architecture or excluded behavior. Check ESM packaging and inspect source only after this plan is saved.
