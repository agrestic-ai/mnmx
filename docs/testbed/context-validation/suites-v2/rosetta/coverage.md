# rosetta version 2 coverage

Version 2 retains all 17 registered cases and adds 3 supplemental cases. The frozen reconstruction passed 20/20 cases. The pinned original at `0c6d10f2785a59c963ee8557c817b6c5b6c27fed` passed 20/20 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Execution commands](baseline-commands.log) · [Review evidence](../../runs/rosetta/iteration-1/review/report.md)

## Registered coverage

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

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| rosetta-R01 | `live-table` | Live tables stay identical across set calls and preserve shallow replacement, locale override and instance isolation. | pass | pass |
| rosetta-R02 | `callback` | Callbacks receive the original object and may return an object or the exact thrown error without transforming it. | pass | pass |
| rosetta-R03 | `template-paths` | Missing params and missing nested values yield empty text, while literal replacement markers, zero and false are preserved. | pass | pass |

## Coverage boundaries

Debug entry and logging, pluralization, locale fallback chains, prototype-sensitive keys, dependency packaging, framework integration, and bundle size. Explicit locale selection and missing-translation behavior are covered.

The [review](../../runs/rosetta/iteration-1/review/report.md) records diagnostic behavior where the requirements leave semantics open.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
