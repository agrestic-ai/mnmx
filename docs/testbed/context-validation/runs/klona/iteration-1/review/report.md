# klona independent review

The frozen reconstruction has a reproduced scoped failure.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/klona/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
## Registered cases

| Suite | Frozen reconstruction | Pinned original |
| --- | --- | --- |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 4/4 | 4/4 |

The rerun matched the recorded candidate and original case statuses.

## Supplemental cases

| Case | Goal and entry | Frozen reconstruction | Pinned original | Expected outcome or observed boundary |
| --- | --- | --- | --- | --- |
| `klona-R-safe-proto-in-array` | `klona-core / proto-key` | pass | fail | Clone an array’s own enumerable __proto__ data property deeply while retaining Array.prototype. |
| `klona-R-signed-zero-nan-typed-view` | `klona-core / typed-array` | pass | pass | Copy a Float64Array subview’s signed zero and NaN values into independent backing bytes. |
| `klona-R-non-index-array-properties` | `klona-core / nested` | ambiguous | ambiguous | Clone an array with an extra ordinary enumerable metadata property. |
| `klona-R-object-valued-regexp-lastindex` | `klona-core / regexp` | fail | fail | Deep-clone object-valued lastIndex on a standard RegExp so mutating the copy leaves the original intact. |

## Findings

- `klona-R-safe-proto-in-array`. Pinned-original defect. The original drops the named data property on arrays. The bundle explicitly requires cloning an own enumerable `__proto__` key, and its indexed-hole policy does not remove that obligation. The reconstruction passes.
- `klona-R-non-index-array-properties`. Goal ambiguity. The reconstruction independently copies the metadata and the original omits it. The scope clarifies indexed array values and explicitly specifies `__proto__`; it does not decide the general policy for named array properties.
- `klona-R-object-valued-regexp-lastindex`. Clear goal ignored and pinned-original defect. Both clone the RegExp but share its `lastIndex` object, so a write through the clone changes the original. The property is explicitly in scope, an ordinary assignment is valid JavaScript, and the goal requires nested mutable values to be independent. The reconstruction directly assigns the state at `index.js:12`.

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/klona/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
