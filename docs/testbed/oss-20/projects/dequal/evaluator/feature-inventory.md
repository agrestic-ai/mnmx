# Scope inventory: dequal

Included and mapped to dequal-core:

- scalars: Strict scalars plus NaN and signed zero (dequal-C01).
- objects: Key order irrelevant (dequal-C02).
- missing: Missing differs from undefined (dequal-C03).
- arrays: Array order and length matter (dequal-C04).
- dates: Timestamp equality (dequal-C05).
- regexp: Compare source and flags (dequal-C06).
- sets: Deep unordered set values (dequal-C07).
- maps: Deep unordered map keys and values (dequal-C08).
- binary: Binary content differs (dequal-C09).
- identity-types: Function identity and type boundaries (dequal-C10).

Additional statement-level behavior is required even where one case samples several values. Excluded: lite mode, cycles, symbols/non-enumerables, custom class/prototype inheritance contracts, duplicate structurally equal Map keys/Set members, multi-byte typed arrays and DataView subview quirks, packaging/types/performance.

This bootstrap captures a practical core, not total upstream compatibility. Upstream tests were inspected; they are not copied into or invoked by this independent suite.
