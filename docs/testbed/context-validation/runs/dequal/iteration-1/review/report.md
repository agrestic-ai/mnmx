# dequal independent review

The frozen reconstruction passed all decided checks in this review.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/dequal/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
## Registered cases

| Suite | Frozen reconstruction | Pinned original |
| --- | --- | --- |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 5/5 | 3/5 |

The rerun matched the recorded candidate and original case statuses.

The following registered pinned-original defects reproduced.

- `dequal-B-map-missing-undefined` conflates a missing Map key with an existing key whose value is undefined.
- `dequal-B-plain-constructor-key` incorrectly uses an ordinary own constructor data property to discriminate types.

## Supplemental cases

| Case | Goal and entry | Frozen reconstruction | Pinned original | Expected outcome or observed boundary |
| --- | --- | --- | --- | --- |
| `dequal-R-nested-mixed-unordered` | `dequal-core / maps` | pass | pass | Compare Maps with reordered Date and object keys, nested Sets, binary values, regular expressions, NaN, and signed zero. |
| `dequal-R-uint8array-window` | `dequal-core / binary` | pass | pass | Compare the visible bytes and lengths of Uint8Array windows over different buffers. |
| `dequal-R-own-hasownproperty-data` | `dequal-core / objects` | pass | pass | Compare own enumerable hasOwnProperty values as data, regardless of key order. |
| `dequal-R-invalid-dates` | `dequal-core / dates` | ambiguous | ambiguous | Compare two Dates with NaN timestamps. |

## Findings

- `dequal-R-invalid-dates`. Goal ambiguity. Both return false. The scope specifies scalar NaN equality and Date timestamp equality without defining whether the scalar rule applies to an invalid Date’s derived timestamp.

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/dequal/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
