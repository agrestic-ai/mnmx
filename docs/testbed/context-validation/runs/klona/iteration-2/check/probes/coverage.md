# klona scoped coverage

All 10 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/klona/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/klona/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/klona/iteration-3). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 4/4 | 4/4 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The original adapter loads the pinned ESM source entry. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## klona-core

| Functionality | Executed cases |
| --- | --- |
| Deep clone mixed object arrays | `klona-C01`, `klona-B-frozen-object-function`, `klona-B-sparse-array-values` |
| Pass through primitive values | `klona-C02` |
| Functions retain identity | `klona-C03` |
| Copy timestamp | `klona-C04`, `klona-X-nan-date` |
| Copy expression flags and lastIndex | `klona-C05` |
| Deep clone keys and values | `klona-C06`, `klona-X-nested-containers` |
| Deep clone set elements | `klona-C07` |
| Copy typed array bytes independently | `klona-C08`, `klona-X-typed-subview`, `klona-B-typed-families` |
| Copy backing buffer | `klona-C09`, `klona-B-array-buffer-mutation` |
| Copy unsafe-looking own key safely | `klona-C10` |

## Outside the bounded scope

The json, lite, and full entry points, cycle and shared-reference preservation, custom classes, property descriptors, symbol and non-enumerable keys, DataView offsets, exotic built-ins, distribution, types, and performance.

## Findings

- `klona-B-sparse-array-values` checks the latest bundle's explicit policy by asserting length, values, and independence of a present object. Hole ownership can vary.

## Version 2 supplemental cases

Version 2 retains the three original suites. The supplemental cases come from the [iteration 1 review](../../runs/klona/iteration-1/review/report.md). Observations with unresolved scope stay in that review. The [baseline](baseline-results.json) includes a fresh pinned-original supplemental run and the frozen iteration 1 comparison.

| Case | Expected outcome | Frozen iteration 1 | Pinned original |
| --- | --- | --- | --- |
| `klona-R-safe-proto-in-array` | Clone an array’s own enumerable __proto__ data property deeply while retaining Array.prototype. | pass | fail |
| `klona-R-signed-zero-nan-typed-view` | Copy a Float64Array subview’s signed zero and NaN values into independent backing bytes. | pass | pass |
| `klona-R-object-valued-regexp-lastindex` | Deep-clone object-valued lastIndex on a standard RegExp so mutating the copy leaves the original intact. | fail | fail |
