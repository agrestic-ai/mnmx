# Independent pre-inspection plan

Prepared from frozen-input goals/README and acceptance cases before opening frozen implementation or builder report.

Requirement: Deep clone acyclic ordinary objects and arrays, Date, RegExp (including lastIndex), Map keys and values, Set elements, ArrayBuffer and typed arrays. Nested mutable values become independent copies, retaining values and container types; primitives including null/undefined and functions pass through unchanged. Clone an own enumerable __proto__ key as a safe data property.

Run all ten stable assertions, preserving their source and semantics. Re-extract the original snapshot and repeat through original-adapter.mjs. Add these independent requirement-derived edges: typed-subview, nested-containers, nan-date. Review failures twice and classify goals versus baseline behavior; do not require architecture or excluded behavior. Check ESM packaging and inspect source only after this plan is saved.
