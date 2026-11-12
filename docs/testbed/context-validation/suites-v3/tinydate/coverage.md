# tinydate version 3 coverage

Version 3 retains all 20 version 2 cases and adds one supplemental case for a local date in year 1001. The frozen iteration 2 reconstruction passed 21/21 cases. The pinned original at `a5780e69748fc0f902480ad129438cfee4c1ae3f` passed 18/21 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Frozen candidate results](../../final-library-review/tinydate-v3-candidate.json) · [Execution commands](baseline-commands.log)

## Registered coverage

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `date-tokens` — YYYY, YY, MM and DD render local calendar values padded to token width for modern four-digit years. | tinydate-C01 | — | tinydate-B01 |
| `time-tokens` — HH mm ss use local 24-hour values and fff uses three-digit milliseconds. | tinydate-C02 | tinydate-X01 | — |
| `literal-text` — Literal text and unbraced token names remain unchanged, including empty templates. | tinydate-C03 | — | — |
| `repeat-tokens` — Repeated tokens all render. | tinydate-C04 | — | — |
| `reuse-renderer` — The same renderer uses each supplied Date rather than retaining the first date. | tinydate-C05 | tinydate-X03 | — |
| `unknown-token` — A recognized braced token absent from built-ins and custom dictionary throws TypeError when rendering. | tinydate-C09 | — | tinydate-B02 |
| `default-now` — Calling renderer without a date uses current local date/time. | tinydate-C10 | — | — |
| `custom-token` — Custom dictionary functions receive the Date and may add tokens. | tinydate-C06 | tinydate-X02 | — |
| `override-token` — Custom dictionary may override built-in tokens and controls its own padding. | tinydate-C07 | — | — |
| `isolated-custom` — Custom token override does not affect another formatter. | tinydate-C08 | — | tinydate-B03 |

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| tinydate-R01 | `override-token` | Repeated custom override functions receive each exact Date and coexist with stock local-time tokens across two formatters. | pass | pass |
| tinydate-R02 | `unknown-token` | A recognized word token absent from both dictionaries throws during rendering even when its name matches an inherited Object method. | pass | fail |
| tinydate-R03 | `default-now` | Default time is read on each call and an explicit date still controls the same renderer. | pass | pass |
| tinydate-R05 | `literal-text` | A literal closing brace without any opener does not turn preceding unbraced text into a date token. | pass | fail |
| tinydate-R06 | `date-tokens` | A local date in year 1001 renders `1001/01/01/02` using `{YYYY}/{YY}/{MM}/{DD}`. | pass | fail |

## Coverage boundaries

Internationalization, timezone conversion, parsing, brace escaping, invalid Date values, non-Date inputs, years outside 1000–9999, performance, and legacy distribution variants.

The [review](../../runs/tinydate/iteration-1/review/report.md) records diagnostic behavior where the requirements leave semantics open.

The pinned original fails tinydate-R02, tinydate-R05, and tinydate-R06. It renders year 1001 as `1001/99/01/02`. The bundle’s 1000–9999 date range covers this case, so the requirement and all prior cases remain in force.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
