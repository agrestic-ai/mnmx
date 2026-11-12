# qss independent review

The frozen reconstruction passed all decided checks in this review.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/qss/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
## Registered cases

| Suite | Frozen reconstruction | Pinned original |
| --- | --- | --- |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 3/3 | 3/3 |

The rerun matched the recorded candidate and original case statuses.

## Supplemental cases

| Case | Goal and entry | Frozen reconstruction | Pinned original | Expected outcome or observed boundary |
| --- | --- | --- | --- | --- |
| `qss-R-all-omitted-literal-prefix` | `qss-encode / literal-prefix` | pass | pass | Return the literal prefix when no pairs remain, and preserve it exactly in a mixed Unicode input. |
| `qss-R-bare-repeated-values` | `qss-decode / repeated-keys` | pass | pass | Accumulate bare, empty and coerced values under a repeated key while preserving other URI-decoded values. |
| `qss-R-signed-scientific-and-nonfinite` | `qss-decode / typed-values` | pass | pass | Coerce signed decimal and exponent text, preserve negative zero, and leave nonfinite text as strings. |
| `qss-R-malformed-utf8-later-pair` | `qss-decode / bad-escape` | pass | pass | Throw URIError on invalid UTF-8 percent escapes even after valid pairs. |
| `qss-R-undefined-array-elements` | `qss-encode / array-values` | ambiguous | ambiguous | Observe the handling of explicit undefined and holes within array-valued parameters. |
| `qss-R-numeric-grammar` | `qss-decode / typed-values` | ambiguous | ambiguous | Observe whether hexadecimal and whitespace-padded text is coerced. |

## Findings

- `qss-R-undefined-array-elements`. Goal ambiguity. The reconstruction omits both. The original emits a pair with `undefined` text for each. The bundle calls out undefined scalar values without deciding the treatment of array elements.
- `qss-R-numeric-grammar`. Goal ambiguity. The reconstruction leaves the three example strings unchanged. The original produces `16`, `0`, and `2`. The bundle specifies finite numeric text and names decimal examples without defining radix prefixes or whitespace trimming.

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/qss/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
