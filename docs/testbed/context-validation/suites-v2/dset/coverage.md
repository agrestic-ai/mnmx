# dset scoped coverage

All 10 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/dset/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/dset/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/dset/iteration-2). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 2/3 | 3/3 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The original adapter loads the pinned ESM source entry. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## dset-core

| Functionality | Executed cases |
| --- | --- |
| Create object chain | `dset-C01`, `dset-X-return-value` |
| Create arrays for integer segments | `dset-C02` |
| Accept array path and numeric segment | `dset-C03`, `dset-B-literal-keys-and-holes` |
| Reuse containers and siblings | `dset-C04`, `dset-X-reuse-array`, `dset-B-reuse-mismatched-container` |
| Replace primitive intermediate | `dset-C05`, `dset-B-replace-null` |
| Final object replaces rather than merges | `dset-C06` |
| Assigned reference retained | `dset-C07` |
| Reject dangerous segments | `dset-C08`, `dset-X-nested-unsafe` |
| Empty array does nothing | `dset-C09` |
| Store null undefined and false | `dset-C10` |

## Outside the bounded scope

Merge mode, invalid roots or paths, negative, fractional and leading-zero array index classification, escaped path syntax, custom prototypes, distribution, types, and package size.

## Findings

- **Pinned implementation defect.** `dset-B-replace-null` expects a null intermediate to be replaced according to the following segment. The original retains null and throws while attempting to assign the next property. The goal requires replacing primitive intermediates.

## Version 2 supplemental cases

Version 2 retains the three original suites. The supplemental cases come from the [iteration 1 review](../../runs/dset/iteration-1/review/report.md). Observations with unresolved scope stay in that review. The [baseline](baseline-results.json) includes a fresh pinned-original supplemental run and the frozen iteration 1 comparison.

| Case | Expected outcome | Frozen iteration 1 | Pinned original |
| --- | --- | --- | --- |
| `dset-R-canonical-integer-beyond-safe-range` | Create arrays for the following nonnegative integer key 9007199254740992 in both array and dotted-string path forms. | fail | pass |
| `dset-R-ordinary-name-reuse` | Reuse an existing object under an ordinary name that shadows an inherited method, preserving siblings and sparse array keys. | pass | pass |
| `dset-R-array-root-repeated-writes` | Perform repeated updates through an array root, retaining holes, assigned identity, and own undefined values. | pass | pass |
