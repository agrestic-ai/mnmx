# Scope inventory: dset

Included and mapped to dset-core:

- nested: Create object chain (dset-C01).
- arrays: Create arrays for integer segments (dset-C02).
- array-path: Accept array path and numeric segment (dset-C03).
- preserve: Reuse containers and siblings (dset-C04).
- replace: Replace primitive intermediate (dset-C05).
- overwrite: Final object replaces rather than merges (dset-C06).
- reference: Assigned reference retained (dset-C07).
- unsafe: Reject dangerous segments (dset-C08).
- empty-path: Empty array does nothing (dset-C09).
- falsy: Store null undefined and false (dset-C10).

Additional statement-level behavior is required even where one case samples several values. Excluded: merge mode, invalid root/path types, negative/fractional/leading-zero index classification, escaped path syntax, prototype-bearing custom objects, distribution formats/types/size.

This bootstrap captures a practical core, not total upstream compatibility. Upstream tests were inspected; they are not copied into or invoked by this independent suite.
