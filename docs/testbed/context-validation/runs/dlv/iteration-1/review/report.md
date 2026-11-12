# dlv independent review

The frozen reconstruction has a reproduced scoped failure.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/dlv/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
## Registered cases

| Suite | Frozen reconstruction | Pinned original |
| --- | --- | --- |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 3/3 | 2/3 |

The rerun matched the recorded candidate and original case statuses.

The following registered pinned-original defects reproduced.

- `dlv-B-empty-string-property` returns the fallback for the valid `length` property of an empty string.

## Supplemental cases

| Case | Goal and entry | Frozen reconstruction | Pinned original | Expected outcome or observed boundary |
| --- | --- | --- | --- | --- |
| `dlv-R-undefined-root-empty-path` | `dlv-core / empty-path` | fail | fail | An empty array path returns the root itself, including an undefined root with an explicit fallback. |
| `dlv-R-primitive-intermediates` | `dlv-core / null-root` | pass | fail | Read inherited properties through numeric zero and boolean false using ordinary JavaScript lookup. |
| `dlv-R-sparse-array-paths` | `dlv-core / undefined` | pass | pass | Look up holes, explicit undefined, null, zero and array length without mutating the input. |
| `dlv-R-undefined-path-nullish-root` | `dlv-core / invalid-path` | pass | pass | An undefined path throws TypeError even when the root is nullish. |

## Findings

- `dlv-R-undefined-root-empty-path`. Clear goal ignored. Both return the fallback object. The explicit empty-array rule returns the root and has no stated exception for undefined. No path segments means there is no terminal lookup or nullish traversal. The reconstruction applies its post-traversal fallback at `index.js:26`. This also reproduces a pinned-original defect.
- `dlv-R-primitive-intermediates`. Pinned-original defect. The original returns the fallback through a falsy intermediate. The reconstruction uses normal JavaScript property lookup and stops only at nullish values. This extends the registered empty-string reproduction to other primitive roots and intermediates.

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/dlv/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
