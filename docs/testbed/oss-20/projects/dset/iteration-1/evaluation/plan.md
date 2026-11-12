# Independent pre-inspection plan

Prepared from frozen-input goals/README and acceptance cases before opening frozen implementation or builder report.

Requirement: Mutate a supplied object along a dotted string or array path. Create objects for ordinary following keys and arrays for nonnegative integer following keys. Reuse existing object/array containers, replace primitive intermediates, overwrite final values without merging, preserve unrelated values. Values retain reference identity. Empty array path is a no-op. Abort traversal when a segment is __proto__, constructor or prototype; never pollute Object.prototype. Prefix containers created before an unsafe segment need not roll back.

Run all ten stable assertions, preserving their source and semantics. Re-extract the original snapshot and repeat through original-adapter.mjs. Add these independent requirement-derived edges: return-value, nested-unsafe, reuse-array. Review failures twice and classify goals versus baseline behavior; do not require architecture or excluded behavior. Check ESM packaging and inspect source only after this plan is saved.
