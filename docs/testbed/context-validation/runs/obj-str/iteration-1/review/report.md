# obj-str independent review

The frozen reconstruction passed all decided checks in this review.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/obj-str/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
## Registered cases

| Suite | Frozen reconstruction | Pinned original |
| --- | --- | --- |
| stable | 9/9 | 9/9 |
| independent | 3/3 | 3/3 |
| breadth | 3/3 | 3/3 |

The rerun matched the recorded candidate and original case statuses.

## Supplemental cases

| Case | Goal and entry | Frozen reconstruction | Pinned original | Expected outcome or observed boundary |
| --- | --- | --- | --- | --- |
| `obj-str-R-literal-empty-key` | `obj-str-classes / literal-keys` | pass | fail | Emit a truthy literal empty key and single separators between selected terms at the start, middle, and end. |
| `obj-str-R-prototype-depth-and-shadow` | `obj-str-classes / inherited-enumerable` | pass | pass | Respect JavaScript enumeration order across multiple prototype levels and suppress shadowed names. |
| `obj-str-R-null-prototype-literal-names` | `obj-str-classes / include-truthy` | pass | pass | Serialize ordinary truthy literal keys in a null-prototype dictionary. |

## Findings

- `obj-str-R-literal-empty-key`. Pinned-original defect. The original loses a leading empty key; the reconstruction preserves it. The goal includes all truthy enumerable string keys and requires emitting each key literally.

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/obj-str/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
