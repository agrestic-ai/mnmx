# Builder report

## Delivered

Implemented the documented ESM compatibility slice in `index.js`, with a Node.js package manifest and behavioral tests. The exported factory provides `locale`, `set`, `table`, and `t`.

## Assumptions and ambiguity

- The initial dictionary is interpreted as a map from locale codes to translation tables. Its outer map is copied; existing locale table objects and values are retained.
- `set` shallow-merges enumerable own properties into an existing object table. When a locale is new, it stores a shallow copy of the supplied object. `table` returns the stored live table.
- A truthy `locale(lang)` selects and returns the locale; a falsey argument queries the current selection. The initial selection is the empty string.
- Translation interpolation uses `{path}` placeholders, trims surrounding whitespace, resolves dot-delimited paths, and stringifies resolved non-null values. Missing and nullish values expand to empty text. The implementation also accepts `{{path}}` as a convenience; that syntax was not specified.
- Key paths may be strings or arrays. Arrays are used directly, allowing numeric array indices. Prototype-sensitive keys are outside scope.
- An explicit truthy third `t` argument selects a locale only for that call. Missing locale/table/key returns `''`; functions receive the params argument unchanged and run synchronously.

## Validation

Ran `npm test` under the available Node runtime: 5 behavioral tests passed, 0 failed. Coverage includes locale state, merge and live table behavior, isolation, selected/overridden locale, dotted and array paths, interpolation edge values, callbacks, missing translations, and raw values.

## Limitations

No upstream implementation or tests were provided or consulted. The goals do not fully define behavior for malformed dictionaries, falsey explicit locale arguments, non-string template values, or unusual path inputs; those cases should not be treated as compatibility guarantees. This implementation addresses the listed acceptance contracts and does not claim full upstream equivalence.
