# clsx independent review

The frozen reconstruction passed all decided checks in this review.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/clsx/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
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
| `clsx-R-empty-key` | `clsx-core / objects` | pass | fail | A truthy empty-string key remains a term and contributes exactly one separator to each adjacent term. |
| `clsx-R-truthiness-not-traversal` | `clsx-core / nested` | pass | pass | Truthy object values select their keys even when the values contain arrays or objects. |
| `clsx-R-inherited-enumerables` | `clsx-core / objects` | ambiguous | ambiguous | Compose an object with an own and an inherited enumerable key. |

## Findings

- `clsx-R-empty-key`. Pinned-original defect. The reconstruction preserves the literal empty key; the original drops it at a leading position or when it is the sole term of an object argument.
- `clsx-R-inherited-enumerables`. Goal ambiguity. The reconstruction emits `own`; the original emits `own inherited`. The goal says “enumerable string object keys” without deciding whether inherited enumerable properties of ordinary objects are included.

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/clsx/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
