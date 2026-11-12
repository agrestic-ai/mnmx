# mitt independent review

The frozen reconstruction passed all decided checks in this review.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/mitt/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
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
| `mitt-R-externally-mutated-live-list` | `mitt-core / snapshot` | pass | pass | Snapshot an active typed handler list when a listener replaces its next entry in the supplied Map’s live array. |
| `mitt-R-same-description-symbols` | `mitt-core / symbols` | pass | pass | Keep different event symbols with identical descriptions separate through registration and removal. |
| `mitt-R-exception-recovery` | `mitt-core / throw` | pass | pass | Propagate the first dispatch’s exact handler exception and allow a later detached dispatch after removal. |

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/mitt/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
