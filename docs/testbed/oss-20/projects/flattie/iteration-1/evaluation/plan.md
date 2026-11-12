# Independent pre-inspection plan

Prepared from frozen-input goals/README and acceptance cases before opening frozen implementation or builder report.

Requirement: Return a new flat object for acyclic objects and arrays without mutation. Join nested string keys and array indices with glue (default dot; empty string also selects dot). Preserve non-object leaves including 0,false,empty string,NaN and function identity. Omit null/undefined and array holes by default; keepNullish true includes these, with holes represented by undefined. Empty containers contribute no keys. Non-object roots return an empty object; null root with default options returns empty object.

Run all ten stable assertions, preserving their source and semantics. Re-extract the original snapshot and repeat through original-adapter.mjs. Add these independent requirement-derived edges: empty-glue, function-leaf, nested-holes. Review failures twice and classify goals versus baseline behavior; do not require architecture or excluded behavior. Check ESM packaging and inspect source only after this plan is saved.
