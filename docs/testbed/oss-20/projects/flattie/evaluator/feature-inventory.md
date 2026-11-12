# Scope inventory: flattie

Included and mapped to flattie-core:

- nested: Flatten nested keys (flattie-C01).
- arrays: Flatten root and nested arrays (flattie-C02).
- glue: Use custom separator (flattie-C03).
- nullish: Drop nullish values by default (flattie-C04).
- keep-nullish: Preserve nullish when requested (flattie-C05).
- holes: Preserve array holes as undefined when requested (flattie-C06).
- leaves: Preserve falsy scalar leaves (flattie-C07).
- empty: Empty containers contribute no keys (flattie-C08).
- invalid-root: Nonobject and null roots return objects (flattie-C09).
- mutation: No mutation or reused result (flattie-C10).

Additional statement-level behavior is required even where one case samples several values. Excluded: cycles, key collisions, escaping separators, symbol/inherited properties, exotic object/prototype behavior, null root with keepNullish true, packaging/types/performance.

This bootstrap captures a practical core, not total upstream compatibility. Upstream tests were inspected; they are not copied into or invoked by this independent suite.
