# flattie independent review

The frozen reconstruction has 2 reproduced scoped failures.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/flattie/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
## Registered cases

| Suite | Frozen reconstruction | Pinned original |
| --- | --- | --- |
| stable | 10/10 | 10/10 |
| independent | 4/4 | 4/4 |
| breadth | 3/3 | 3/3 |

The rerun matched the recorded candidate and original case statuses.

## Supplemental cases

| Case | Goal and entry | Frozen reconstruction | Pinned original | Expected outcome or observed boundary |
| --- | --- | --- | --- | --- |
| `flattie-R-literal-own-proto-leaf` | `flattie-core / nested` | fail | fail | Preserve an ordinary literal own enumerable __proto__ key with a numeric value. |
| `flattie-R-literal-own-proto-nullish` | `flattie-core / keep-nullish` | fail | fail | With keepNullish enabled, preserve an ordinary literal own __proto__ key with a null value as data. |
| `flattie-R-holes-only-and-signed-zero` | `flattie-core / holes` | pass | pass | Omit holes by default, retain hole paths as own undefined when requested, and preserve negative zero. |
| `flattie-R-empty-prefix-mixed-path` | `flattie-core / nested` | pass | pass | Apply the clarified empty-prefix behavior through nested objects, an array index and a terminal empty-string key. |

## Findings

- `flattie-R-literal-own-proto-leaf`. Clear goal ignored and pinned-original defect. Both lose the own key. The input is an ordinary object literal with a computed string property, so the scope exclusion of exotic object/prototype behavior does not exclude this data. The reconstruction writes to the output through a legacy setter (`index.js:37`).
- `flattie-R-literal-own-proto-nullish`. Clear goal ignored and pinned-original defect. Both omit the own key and set the fresh result’s prototype to null. The scoped keep-nullish contract calls for an own key. The reconstruction’s assignment at `index.js:32` reaches the prototype setter.

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/flattie/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
