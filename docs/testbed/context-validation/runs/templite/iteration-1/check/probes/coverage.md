# templite scope and execution

Pinned revision `b402daee7f92a2795d8c10af775ed1853b217db4` passed 16/16 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 10, 3, 3 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-2 byte for byte. The independent suite comes from iteration-2. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 10 acceptance entries have executed coverage.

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

The new cases combine multiple documented forms and pass frozen inputs, preserving literal text, sparse entries, and JavaScript replacement-marker characters.

## Coverage boundaries

HTML escaping as a feature, control flow, helpers, multiline placeholder keys, prototype-sensitive keys, and traversal beyond falsey intermediate primitives.

The original uses the archived source entry under src/. Candidate commands import the required root index.js. The original run uses the historical import adapters for the stable and independent suites.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
