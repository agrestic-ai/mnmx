# Independent iteration-2 evaluation plan

Written from the frozen input bundle and acceptance cases before opening candidate source or reports.

Run the unchanged stable evaluator against the frozen reconstruction, repeat the exact iteration-1 independent extra probes with the same IDs, and rerun both against the original snapshot through its adapter. Preserve raw logs, probe code, baseline arrays and same-ID movement. Classify every nonpass against the scoped goals; source review is separate qualitative evidence. Do not edit frozen inputs, probes, implementation, or excluded scope.

- rosetta-C01 → rosetta-state: New instance has empty locale; locale truthy argument sets it and falsey arguments query it.
- rosetta-C02 → rosetta-translate: Translation uses selected locale and interpolates provided template data.
- rosetta-C03 → rosetta-translate: Explicit translation locale overrides selection for one call without changing selected locale.
- rosetta-C04 → rosetta-translate: Translation key supports dotted string and array path including numeric array indices.
- rosetta-C05 → rosetta-translate: Template supports trimmed nested data paths; unresolved/null placeholders become empty strings; zero/false retain text.
- rosetta-C06 → rosetta-translate: Function translation receives params by identity and its return value is returned.
- rosetta-C07 → rosetta-translate: Missing locale, missing key, or translation before locale selection quietly returns empty string.
- rosetta-C08 → rosetta-state: set returns undefined, creates languages and shallowly merges or overrides top-level keys.
- rosetta-C09 → rosetta-state: table returns undefined for missing language and live dictionary reference for existing language.
- rosetta-C10 → rosetta-state: Instances created without shared dictionaries maintain separate locale and translation state.
- rosetta-C11 → rosetta-translate: Non-string non-function translation values such as 0, false, null and objects pass through unchanged.

Scope and exclusions reviewed from bundle/README.md; goal IDs: rosetta-state, rosetta-translate.
