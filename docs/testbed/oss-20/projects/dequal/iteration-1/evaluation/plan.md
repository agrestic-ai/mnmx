# Independent pre-inspection plan

Prepared from frozen-input goals/README and acceptance cases before opening frozen implementation or builder report.

Requirement: Compare acyclic supported values recursively without mutation. Scalars use strict equality plus NaN equals NaN (0 equals -0); functions compare identity. Plain objects compare own enumerable string keys independent of insertion order, distinguishing absent and undefined keys. Arrays compare length and order. Dates compare timestamp; regexps compare source/flags. Sets and Maps compare contents without insertion-order sensitivity using deep value equality including object keys. Compare same-type ArrayBuffers, Uint8Array and full-buffer DataViews by byte content. Different supported container types are unequal.

Run all ten stable assertions, preserving their source and semantics. Re-extract the original snapshot and repeat through original-adapter.mjs. Add these independent requirement-derived edges: nested-map-negative, binary-types, frozen-nested. Review failures twice and classify goals versus baseline behavior; do not require architecture or excluded behavior. Check ESM packaging and inspect source only after this plan is saved.
