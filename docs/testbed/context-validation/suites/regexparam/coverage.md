# regexparam scope and execution

Pinned revision `d05da2631beb7c5620774dae207cb09c7cbf24cc` passed 17/17 assertions on Node v26.13.0. The stable, independent, and breadth suites contributed 11, 3, 3 cases respectively. [Results](baseline-results.json) · [Commands](baseline-commands.log) · [Candidate suite configuration](suite-config.json)

The stable probe matches the evaluator and iteration-2 byte for byte. The independent suite comes from iteration-2. The canonical, latest historical, and inherited-context bundles agree on the scoped behavioral requirements. All 11 acceptance entries have executed coverage.

| Behavioral contract | Stable | Independent | Breadth |
| --- | --- | --- | --- |
| `static-route` — Static routes match case insensitively, permit one trailing slash, and reject extra segments or absent leading slash. | regexparam-C01 | — | — |
| `root-route` — Root route accepts / and empty path. | regexparam-C02 | — | — |
| `named-parameters` — Named parameters capture one nonempty segment each and keys preserve encounter order. | regexparam-C03 | regexparam-X01 | — |
| `optional-parameter` — Optional trailing named segment may be absent or present. | regexparam-C04 | — | regexparam-B01 |
| `suffix-parameter` — A parameter with .mp4 suffix captures its stem and rejects other suffixes. | regexparam-C05 | — | — |
| `wildcards` — Wildcard key is * and capture includes multiple path segments; optional wildcard permits missing slash. | regexparam-C06 | — | regexparam-B02 |
| `loose-boundary` — Loose matching permits following path segments but does not match partial segment prefixes. | regexparam-C07 | regexparam-X02 | — |
| `regexp-pass-through` — RegExp input is returned by identity and keys is false; loose has no effect. | regexparam-C08 | — | — |
| `inject-values` — Injection substitutes named and wildcard values, retaining suffixes and trailing slash. | regexparam-C09 | — | — |
| `inject-missing` — Absent required value retains the :name marker; absent optional and wildcard segments disappear. | regexparam-C10 | regexparam-X03 | regexparam-B03 |
| `inject-no-values` — Injecting a parameterized route without values throws TypeError. | regexparam-C11 | — | — |

The suite observes captures and match boundaries through RegExp execution. It allows any equivalent pattern source.

## Coverage boundaries

Full path-to-regexp grammar, escaping arbitrary regex metacharacters in static routes, URL encoding and decoding, repeated and trailing empty path segments, numeric and falsey injection values, named capture group interpretation, and distribution builds.

The original uses the archived source entry under src/. Candidate commands import the required root index.js. The original run uses the historical import adapters for the stable and independent suites.

These executions establish evidence for the bounded goals and listed scenarios. Upstream distribution and full upstream test runs are outside this audit.
