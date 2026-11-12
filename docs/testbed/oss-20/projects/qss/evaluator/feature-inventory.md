# Feature inventory

Included: Serialize flat query values and arrays, optional literal prefix; parse simple unescaped keys and URI encoded values with scalar coercion and repeated keys.

Excluded: Percent-encoded key decoding (documentation conflicts with source), prototype-like keys, nested structures, raw = in values, empty & segments, leading ?, URLSearchParams plus-as-space rules and browser/UMD distribution.

- encode: scalar-values, escaped-values, array-values, undefined-values, literal-prefix
- decode: typed-values, repeated-keys, empty-values, uri-values, bad-escape

Each included acceptance entry maps to a stable semantic case in acceptance-cases.json. Baseline results are executed observations; no claim about a reconstruction or exhaustive upstream compatibility is made.
