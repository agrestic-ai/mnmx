# tinydate scope and execution

Pinned revision `a5780e69748fc0f902480ad129438cfee4c1ae3f` passed 16/16 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 10, 3, 3 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-2 byte for byte. The independent suite comes from iteration-2. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 10 acceptance entries have executed coverage.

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

The date inputs use local Date construction as the contract specifies. The extreme supported years are tested together with all built-in tokens, and the unknown-token test observes the rendering call separately from formatter creation.

## Coverage boundaries

Internationalization, timezone conversion, parsing, brace escaping, invalid Date values, non-Date inputs, years outside 1000–9999, performance, and legacy distribution variants.

The original uses the archived source entry under src/. Candidate commands import the required root index.js. The original run uses the historical import adapters for the stable and independent suites.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
