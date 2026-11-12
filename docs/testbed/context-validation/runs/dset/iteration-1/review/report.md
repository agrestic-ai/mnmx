# dset independent review

The frozen reconstruction has a reproduced scoped failure.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/dset/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
## Registered cases

| Suite | Frozen reconstruction | Pinned original |
| --- | --- | --- |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 3/3 | 2/3 |

The rerun matched the recorded candidate and original case statuses.

The following registered pinned-original defects reproduced.

- `dset-B-replace-null` throws on a null intermediate instead of replacing it.

## Supplemental cases

| Case | Goal and entry | Frozen reconstruction | Pinned original | Expected outcome or observed boundary |
| --- | --- | --- | --- | --- |
| `dset-R-canonical-integer-beyond-safe-range` | `dset-core / arrays` | fail | pass | Create arrays for the following nonnegative integer key 9007199254740992 in both array and dotted-string path forms. |
| `dset-R-ordinary-name-reuse` | `dset-core / preserve` | pass | pass | Reuse an existing object under an ordinary name that shadows an inherited method, preserving siblings and sparse array keys. |
| `dset-R-array-root-repeated-writes` | `dset-core / array-path` | pass | pass | Perform repeated updates through an array root, retaining holes, assigned identity, and own undefined values. |

## Findings

- `dset-R-canonical-integer-beyond-safe-range`. Clear goal ignored. The reconstruction creates two plain objects because its selection requires a safe integer (`index.js:3–8`); the pinned original creates arrays. The goal specifies nonnegative integers and lists excluded index forms without a safe-integer ceiling. This integer is represented exactly as a Number. It is a named property on an array under JavaScript semantics; the assertion concerns container selection and the stored value, with no array-length expectation.

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/dset/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
