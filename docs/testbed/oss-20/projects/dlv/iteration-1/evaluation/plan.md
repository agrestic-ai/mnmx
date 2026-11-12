# Independent pre-inspection plan

Prepared from frozen-input goals/README and acceptance cases before opening frozen implementation or builder report.

Requirement: Read dotted string paths or arrays of string/number segments without mutation. Missing or undefined terminal values return the optional default (undefined if omitted); terminal null, false, zero and empty string remain values. Nullish intermediate/root values safely yield the default. Empty array path returns root. Undefined path throws TypeError (chosen compatibility contract despite README conflict).

Run all ten stable assertions, preserving their source and semantics. Re-extract the original snapshot and repeat through original-adapter.mjs. Add these independent requirement-derived edges: empty-segments, numeric-segment, immutable-path. Review failures twice and classify goals versus baseline behavior; do not require architecture or excluded behavior. Check ESM packaging and inspect source only after this plan is saved.
