# dlv scoped coverage

All 10 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/dlv/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/dlv/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/dlv/iteration-2). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 2/3 | 3/3 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The original adapter loads the pinned ESM source entry. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## dlv-core

| Functionality | Executed cases |
| --- | --- |
| Read dotted nested path | `dlv-C01`, `dlv-X-empty-segments` |
| Array segments preserve literal dots | `dlv-C02`, `dlv-X-numeric-segment` |
| Missing path uses default | `dlv-C03`, `dlv-B-default-identity` |
| Explicit undefined uses default | `dlv-C04` |
| Defined falsy terminal values survive | `dlv-C05`, `dlv-B-empty-string-property` |
| Nullish roots and intermediate are safe | `dlv-C06` |
| Return nested value by reference | `dlv-C07`, `dlv-X-immutable-path` |
| Empty array returns root | `dlv-C08`, `dlv-B-empty-path-falsy-root` |
| Undefined path fails | `dlv-C09` |
| Absent default remains undefined | `dlv-C10` |

## Outside the bounded scope

Escaped dots, bracket syntax, setters, policy beyond ordinary JavaScript lookup, CommonJS and browser builds, types, and package size.

## Findings

- **Pinned implementation defect.** `dlv-B-empty-string-property` expects zero for an empty string's `length` through both a nested dotted path and an array path from the root. The original treats a falsy current value as a missing path and returns the fallback. The scope calls for normal JavaScript lookup and specifies nullish short-circuiting.
- The original README disagreement on an undefined path is already resolved in the bundle. `dlv-C09` exercises the scoped TypeError.
