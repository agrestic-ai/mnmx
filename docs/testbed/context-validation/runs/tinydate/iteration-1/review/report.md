# tinydate independent reconstruction review

The frozen candidate passed 16/16 cases in the initial Agrestic run. I verified the reconstruction archive and frozen file digests against the artifact manifest. I re-ran the registered cases and exercised the [review plan](plan.md) using supplemental probes on Node v26.13.0. The comparison uses original revision `a5780e69748fc0f902480ad129438cfee4c1ae3f` extracted from its checksum-verified archive. [Raw results](results.json) · [Versioned suite](../../../../suites-v2/tinydate/coverage.md)

| Execution | Frozen candidate | Pinned original |
| --- | ---: | ---: |
| Stable | 10/10 | 10/10 |
| Independent | 3/3 | 3/3 |
| Breadth | 3/3 | 3/3 |
| Supplemental | 3/4 | 2/4 |
| **Versioned total** | **19/20** | **18/20** |

One diagnostic case ran outside the versioned gate.

The versioned suite ran through Agrestic with a zero-repair budget and withheld acceptance on the same failing cases.

## Findings

- **tinydate-R02 (clear requirement ignored and reference defect).** Both implementations accept {toString} through a prototype lookup. It is a recognized word token and absent from both the built-in token set and the supplied custom dictionary. The unknown-token goal requires a render-time TypeError.
- **tinydate-R05 (reference defect).** The original treats text ending in a lone closing brace as a token and throws TypeError. The candidate preserves the text. This exercises the literal-text requirement with no opening brace and no escaping syntax.
- **tinydate-R04 (scope ambiguity).** The pinned original preserves empty and punctuation-only brace pairs and the candidate treats them as unknown tokens. The bundle distinguishes recognized tokens but leaves the token grammar unspecified.

Fresh process reruns reproduced every reported divergence. The versioned suite retains checks grounded in the bundle even when the pinned original fails.

## Supplemental checks

- **tinydate-R01** · Repeated custom override functions receive each exact Date and coexist with stock local-time tokens across two formatters.
- **tinydate-R02** · A recognized word token absent from both dictionaries throws during rendering even when its name matches an inherited Object method.
- **tinydate-R03** · Default time is read on each call and an explicit date still controls the same renderer.
- **tinydate-R05** · A literal closing brace without any opener does not turn preceding unbraced text into a date token.
