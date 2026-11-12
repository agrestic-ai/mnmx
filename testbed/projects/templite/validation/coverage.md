# templite version 2 coverage

Version 2 retains all 16 registered cases and adds 3 supplemental cases. The frozen reconstruction passed 19/19 cases. The pinned original at `b402daee7f92a2795d8c10af775ed1853b217db4` passed 19/19 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Execution commands](baseline-commands.log) · [Review evidence](../../runs/templite/iteration-1/review/report.md)

## Registered coverage

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `object-placeholder` — Simple object placeholder interpolation preserves surrounding literal text. | templite-C01 | — | — |
| `array-placeholder` — Array indices can supply placeholder values. | templite-C02 | — | — |
| `nested-path` — Dot paths traverse nested objects and arrays. | templite-C03 | — | templite-B01 |
| `trimmed-path` — Whitespace surrounding path text is ignored. | templite-C04 | templite-X03 | — |
| `missing-null` — Unresolved paths and null/undefined values produce empty text. | templite-C05 | templite-X01 | — |
| `falsey-values` — Resolved zero and false interpolate as their string values. | templite-C06 | — | — |
| `repeat-placeholder` — Every repeated placeholder is replaced. | templite-C07 | — | — |
| `literal-multiline` — Literal newlines and unmatched single braces are preserved. | templite-C08 | — | — |
| `no-html-escape` — Interpolation performs ordinary string conversion without HTML escaping. | templite-C09 | templite-X02 | templite-B03 |
| `immutable-input` — Rendering leaves data and template unchanged; empty or placeholder-free strings remain unchanged. | templite-C10 | — | templite-B02 |

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| templite-R01 | `nested-path` | Repeated Unicode paths and sparse array indices render independently while nullish intermediate values resolve empty. | pass | pass |
| templite-R02 | `no-html-escape` | String coercion gets the string hint and inserted braces or replacement markers stay literal. | pass | pass |
| templite-R03 | `literal-multiline` | Non-placeholder single braces and line endings remain byte-for-byte unchanged around ordinary placeholders. | pass | pass |

## Coverage boundaries

HTML escaping as a feature, control flow, helpers, multiline placeholder keys, prototype-sensitive keys, and traversal beyond falsey intermediate primitives.

The [review](../../runs/templite/iteration-1/review/report.md) records diagnostic behavior where the requirements leave semantics open.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
