# clsx scoped coverage

All 10 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/clsx/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/clsx/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/clsx/iteration-2). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 3/3 | 3/3 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The original adapter loads the pinned ESM source entry. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## clsx-core

| Functionality | Executed cases |
| --- | --- |
| Join strings in order | `clsx-C01` |
| Discard falsy and boolean terms | `clsx-C02` |
| Retain nonzero numbers | `clsx-C03`, `clsx-X-nonfinite` |
| Recursively flatten mixed arrays | `clsx-C04`, `clsx-X-nested-falsy` |
| Truthy keys retained | `clsx-C05`, `clsx-X-numeric-keys`, `clsx-B-truthy-values` |
| No arguments or empty containers | `clsx-C06` |
| Preserve repeated classes | `clsx-C07` |
| Preserve embedded whitespace | `clsx-C08`, `clsx-B-literal-whitespace` |
| Do not mutate nested input | `clsx-C09`, `clsx-B-frozen-sparse` |
| Default and named are same function | `clsx-C10` |

## Outside the bounded scope

The lite entry point, CommonJS and browser builds, TypeScript declarations, performance and size, cyclic inputs, symbols, and exotic objects.

## Version 2 supplemental cases

Version 2 retains the three original suites. The supplemental cases come from the [iteration 1 review](../../runs/clsx/iteration-1/review/report.md). Observations with unresolved scope stay in that review. The [baseline](baseline-results.json) includes a fresh pinned-original supplemental run and the frozen iteration 1 comparison.

| Case | Expected outcome | Frozen iteration 1 | Pinned original |
| --- | --- | --- | --- |
| `clsx-R-empty-key` | A truthy empty-string key remains a term and contributes exactly one separator to each adjacent term. | pass | fail |
| `clsx-R-truthiness-not-traversal` | Truthy object values select their keys even when the values contain arrays or objects. | pass | pass |
