# qss scoped coverage

All 10 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/qss/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/qss/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/qss/iteration-2). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 3/3 | 3/3 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The stable baseline uses the original adapter. The other suites load a byte-identical copy of the pinned source entry with an ESM extension. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## qss-encode

| Functionality | Executed cases |
| --- | --- |
| Encode flat string, number and boolean values in enumeration order | `qss-C01` |
| URI encode keys and values including spaces, ampersands and Unicode | `qss-C02` |
| Arrays produce repeated key/value pairs; empty arrays produce no pairs | `qss-C03`, `qss-X01`, `qss-B-mixed-order` |
| Undefined scalar values are omitted; null serializes as null text | `qss-C04` |
| Prefix is prepended literally with no automatic separator; empty input preserves prefix | `qss-C05` |

## qss-decode

| Functionality | Executed cases |
| --- | --- |
| Decoded true/false literals become booleans and finite numeric text including zero and decimal becomes numbers | `qss-C06`, `qss-B-encoded-scalar-coercion` |
| Repeated keys accumulate decoded values in encounter order | `qss-C07`, `qss-X02` |
| Bare keys and empty assignments decode to empty string; empty query produces {} | `qss-C08` |
| Percent-encoded values decode to text; plus remains a literal plus | `qss-C09`, `qss-B-roundtrip-simple-keys` |
| Malformed percent encoding throws URIError | `qss-C10`, `qss-X03` |

## Outside the bounded scope

Percent-decoded keys, prototype-like keys, nested structures, raw equals signs in decoded values, empty ampersand segments, leading question marks, plus-as-space decoding, and browser or UMD distributions.

## Version 2 supplemental cases

Version 2 retains the three original suites. The supplemental cases come from the [iteration 1 review](../../runs/qss/iteration-1/review/report.md). Observations with unresolved scope stay in that review. The [baseline](baseline-results.json) includes a fresh pinned-original supplemental run and the frozen iteration 1 comparison.

| Case | Expected outcome | Frozen iteration 1 | Pinned original |
| --- | --- | --- | --- |
| `qss-R-all-omitted-literal-prefix` | Return the literal prefix when no pairs remain, and preserve it exactly in a mixed Unicode input. | pass | pass |
| `qss-R-bare-repeated-values` | Accumulate bare, empty and coerced values under a repeated key while preserving other URI-decoded values. | pass | pass |
| `qss-R-signed-scientific-and-nonfinite` | Coerce signed decimal and exponent text, preserve negative zero, and leave nonfinite text as strings. | pass | pass |
| `qss-R-malformed-utf8-later-pair` | Throw URIError on invalid UTF-8 percent escapes even after valid pairs. | pass | pass |
