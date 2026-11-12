# regexparam version 2 coverage

Version 2 retains all 17 registered cases and adds 4 supplemental cases. The frozen reconstruction passed 21/21 cases. The pinned original at `d05da2631beb7c5620774dae207cb09c7cbf24cc` passed 21/21 on Node v26.13.0. [Fresh original results](baseline-results.json) · [Execution commands](baseline-commands.log) · [Review evidence](../../runs/regexparam/iteration-1/review/report.md)

## Registered coverage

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

## Supplemental coverage

| Case | Acceptance entry | Scenario | Frozen candidate | Pinned original |
| --- | --- | --- | --- | --- |
| regexparam-R01 | `named-parameters` | Multiple named parameters capture nonempty values in order and reject wrong, missing or extra segments. | pass | pass |
| regexparam-R02 | `loose-boundary` | Loose optional routing admits a complete parent segment and nested paths while preserving the capture boundary. | pass | pass |
| regexparam-R03 | `inject-missing` | Injection removes absent optional and wildcard segments, preserves required markers and suffixes, and keeps literal trailing slash. | pass | pass |
| regexparam-R04 | `suffix-parameter` | A literal .mp4 suffix accepts a dotted stem and rejects the same text with a non-dot separator or extra segment. | pass | pass |

## Coverage boundaries

Full path-to-regexp grammar, escaping arbitrary regex metacharacters in static routes, URL encoding and decoding, repeated and trailing empty path segments, numeric and falsey injection values, named capture group interpretation, and distribution builds.

The [review](../../runs/regexparam/iteration-1/review/report.md) records diagnostic behavior where the requirements leave semantics open.

Suite commands need Node 22+ on PATH and refer only to scripts and case files inside the suite directory. When relocating the suite, rebase the absolute suiteRoot, cases, and script paths in suite-config.json. Agrestic supplies the candidate path.
