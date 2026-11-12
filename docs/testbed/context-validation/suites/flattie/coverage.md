# flattie scoped coverage

All 10 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/flattie/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/flattie/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/flattie/iteration-3). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 10/10 | 10/10 |
| independent | 4/4 | 4/4 |
| breadth | 3/3 | 3/3 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The original adapter loads the pinned ESM source entry. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## flattie-core

| Functionality | Executed cases |
| --- | --- |
| Flatten nested keys | `flattie-C01`, `flattie-X-empty-prefix` |
| Flatten root and nested arrays | `flattie-C02` |
| Use custom separator | `flattie-C03`, `flattie-X-empty-glue` |
| Drop nullish values by default | `flattie-C04` |
| Preserve nullish when requested | `flattie-C05` |
| Preserve array holes as undefined when requested | `flattie-C06`, `flattie-X-nested-holes` |
| Preserve falsy scalar leaves | `flattie-C07`, `flattie-X-function-leaf` |
| Empty containers contribute no keys | `flattie-C08`, `flattie-B-empty-containers-kept-nullish` |
| Nonobject and null roots return objects | `flattie-C09`, `flattie-B-root-function` |
| No mutation or reused result | `flattie-C10`, `flattie-B-frozen-mixed-depth` |

## Outside the bounded scope

Cycles, key collisions and escaping, symbol and inherited keys, exotic objects, a null root with keepNullish enabled, packaging, types, and performance.

## Findings

- `flattie-X-empty-prefix` exercises the clarification carried from the iteration 3 README. Empty accumulated prefixes add no separator, and an empty leaf key is retained. The registered nested entry and its historical probe apply together with this clarification.
