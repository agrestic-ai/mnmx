# Builder report

## Implementation

Added a dependency-free ESM package with the default `templite(template, values)` export. It replaces each same-line `{{...}}` expression, trims the expression, resolves dot-separated property paths (including array indices), and emits an empty string for missing or nullish values. Other values use JavaScript `String()` conversion. Literal newlines, unmatched braces, and surrounding text are preserved.

## Assumptions and ambiguities

- A placeholder expression is recognized only when its contents contain no braces or CR/LF. This preserves multiline expressions and unmatched brace sequences literally.
- An empty trimmed expression resolves to empty text.
- Path lookup uses ordinary JavaScript property access. Prototype-sensitive paths are outside the documented scope.
- Input types outside the specified string template and object/array values are unspecified.

## Validation

Ran `npm test` with Node v26.13.0. All 6 behavioral tests passed, covering object and array lookups, nested paths, trimming, missing/nullish handling, false and zero, repeated placeholders, literal newlines/braces, unescaped string conversion, and non-mutation/unchanged templates.

## Limitations

The README excludes HTML escaping, control flow, helpers, multiline keys, prototype-sensitive keys, and traversal beyond falsey primitive intermediates. This reconstruction implements only the stated interpolation slice and does not claim compatibility beyond it. Validation used Node 26; Node 22 compatibility follows from the basic ESM and string APIs used but was not directly run here.
