# Scope inventory: dlv

Included and mapped to dlv-core:

- nested: Read dotted nested path (dlv-C01).
- array-path: Array segments preserve literal dots (dlv-C02).
- missing: Missing path uses default (dlv-C03).
- undefined: Explicit undefined uses default (dlv-C04).
- falsy: Defined falsy terminal values survive (dlv-C05).
- null-root: Nullish roots and intermediate are safe (dlv-C06).
- reference: Return nested value by reference (dlv-C07).
- empty-path: Empty array returns root (dlv-C08).
- invalid-path: Undefined path fails (dlv-C09).
- no-default: Absent default remains undefined (dlv-C10).

Additional statement-level behavior is required even where one case samples several values. Excluded: escaped dots/bracket syntax, setters, inherited-property policy beyond normal JS lookup, browser/CommonJS builds, types, size targets.

This bootstrap captures a practical core, not total upstream compatibility. Upstream tests were inspected; they are not copied into or invoked by this independent suite.
