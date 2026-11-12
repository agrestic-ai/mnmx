# dequal scoped coverage

All 10 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/dequal/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/dequal/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/dequal/iteration-2). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 3/5 | 5/5 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The original adapter loads the pinned ESM source entry. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## dequal-core

| Functionality | Executed cases |
| --- | --- |
| Strict scalars plus NaN and signed zero | `dequal-C01` |
| Key order irrelevant | `dequal-C02`, `dequal-X-frozen-nested`, `dequal-B-plain-constructor-key` |
| Missing differs from undefined | `dequal-C03` |
| Array order and length matter | `dequal-C04` |
| Timestamp equality | `dequal-C05` |
| Compare source and flags | `dequal-C06`, `dequal-B-regex-source-and-state` |
| Deep unordered set values | `dequal-C07`, `dequal-B-deep-set-differences` |
| Deep unordered map keys and values | `dequal-C08`, `dequal-X-nested-map-negative`, `dequal-B-map-missing-undefined` |
| Binary content differs | `dequal-C09`, `dequal-B-binary-differences` |
| Function identity and type boundaries | `dequal-C10`, `dequal-X-binary-types` |

## Outside the bounded scope

The lite entry point, cyclic values, symbols and non-enumerable keys, custom prototypes, duplicate structurally equal Set members or Map keys, multi-byte typed arrays, DataView subviews, and distribution and performance.

## Findings

- **Pinned implementation defect.** `dequal-B-map-missing-undefined` compares Maps of equal size with different primitive keys and undefined values. The original checks `get` without first checking key presence and returns true. Both directions must return false because the keys differ.
- **Pinned implementation defect.** `dequal-B-plain-constructor-key` compares two ordinary object literals whose own enumerable `constructor` data keys have separately allocated but equal object values. The original uses the property as a type discriminator and returns false. The goal treats ordinary own enumerable keys as data.

## Version 2 supplemental cases

Version 2 retains the three original suites. The supplemental cases come from the [iteration 1 review](../../runs/dequal/iteration-1/review/report.md). Observations with unresolved scope stay in that review. The [baseline](baseline-results.json) includes a fresh pinned-original supplemental run and the frozen iteration 1 comparison.

| Case | Expected outcome | Frozen iteration 1 | Pinned original |
| --- | --- | --- | --- |
| `dequal-R-nested-mixed-unordered` | Compare Maps with reordered Date and object keys, nested Sets, binary values, regular expressions, NaN, and signed zero. | pass | pass |
| `dequal-R-uint8array-window` | Compare the visible bytes and lengths of Uint8Array windows over different buffers. | pass | pass |
| `dequal-R-own-hasownproperty-data` | Compare own enumerable hasOwnProperty values as data, regardless of key order. | pass | pass |
