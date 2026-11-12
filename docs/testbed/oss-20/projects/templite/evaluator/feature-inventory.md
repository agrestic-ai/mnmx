# Feature inventory

Included: Interpolate double-brace single-line placeholders with trimmed dot paths, array indices, string coercion and empty missing/null values.

Excluded: HTML escaping, control flow, helper syntax, multiline placeholder keys, prototype-sensitive keys, and traversing beyond a falsey primitive intermediate value.

- render: object-placeholder, array-placeholder, nested-path, trimmed-path, missing-null, falsey-values, repeat-placeholder, literal-multiline, no-html-escape, immutable-input

Each included acceptance entry maps to a stable semantic case in acceptance-cases.json. Baseline results are executed observations; no claim about a reconstruction or exhaustive upstream compatibility is made.
