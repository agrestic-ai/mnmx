# rosetta scope and execution

Pinned revision `0c6d10f2785a59c963ee8557c817b6c5b6c27fed` passed 17/17 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 11, 3, 3 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-2 byte for byte. The independent suite comes from iteration-2. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 11 acceptance entries have executed coverage.

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `initial-locale` — New instance has empty locale; locale truthy argument sets it and falsey arguments query it. | rosetta-C01 | — | — |
| `merge-table` — set returns undefined, creates languages and shallowly merges or overrides top-level keys. | rosetta-C08 | rosetta-X01 | — |
| `live-table` — table returns undefined for missing language and live dictionary reference for existing language. | rosetta-C09 | — | rosetta-B03 |
| `instance-isolation` — Instances created without shared dictionaries maintain separate locale and translation state. | rosetta-C10 | — | — |
| `basic-translation` — Translation uses selected locale and interpolates provided template data. | rosetta-C02 | — | — |
| `locale-override` — Explicit translation locale overrides selection for one call without changing selected locale. | rosetta-C03 | — | rosetta-B01 |
| `nested-paths` — Translation key supports dotted string and array path including numeric array indices. | rosetta-C04 | — | — |
| `template-paths` — Template supports trimmed nested data paths; unresolved/null placeholders become empty strings; zero/false retain text. | rosetta-C05 | — | rosetta-B02 |
| `callback` — Function translation receives params by identity and its return value is returned. | rosetta-C06 | rosetta-X03 | — |
| `missing-translation` — Missing locale, missing key, or translation before locale selection quietly returns empty string. | rosetta-C07 | — | — |
| `raw-values` — Non-string non-function translation values such as 0, false, null and objects pass through unchanged. | rosetta-C11 | rosetta-X02 | — |

The project focus mentions locale fallback. Here the evaluated behavior is selection of an explicit locale or the current locale and empty text for a miss. The bundle excludes chains.

## Coverage boundaries

Debug entry and logging, pluralization, locale fallback chains, prototype-sensitive keys, dependency packaging, framework integration, and bundle size. Explicit locale selection and missing-translation behavior are covered.

The original uses the archived source entry under src/. Candidate commands import the required root index.js. The original run uses the historical import adapters for the stable and independent suites.

The breadth run links archived dlv and templite source through temporary package metadata. The upstream source files remain byte-identical to their archives.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
