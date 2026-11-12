# Feature inventory

Included: Default production translation API: locale state, shallow table merging, dot/array key lookup, template interpolation, translation callbacks, missing values and live table access.

Excluded: Debug entry/logging, pluralization framework, locale fallback chains, prototype-sensitive keys, dependency packaging, framework integration and bundle size.

- state: initial-locale, merge-table, live-table, instance-isolation
- translate: basic-translation, locale-override, nested-paths, template-paths, callback, missing-translation, raw-values

Each included acceptance entry maps to a stable semantic case in acceptance-cases.json. Baseline results are executed observations; no claim about a reconstruction or exhaustive upstream compatibility is made.
