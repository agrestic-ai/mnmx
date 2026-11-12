# mri scoped coverage

All 11 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/mri/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/mri/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/mri/iteration-2). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 11/11 | 11/11 |
| independent | 2/3 | 3/3 |
| breadth | 4/4 | 4/4 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The stable baseline uses the original adapter. The other suites load a byte-identical copy of the pinned source entry with an ESM extension. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## mri-parse

| Functionality | Executed cases |
| --- | --- |
| No arguments returns {_:[]} | `mri-C01` |
| Long flags accept = or a following value; numeric flag values coerce but positional numeric text remains text | `mri-C02`, `mri-B-long-coercion` |
| In -abc followed by text, a and b are true and c gets the text | `mri-C03`, `mri-B-declared-short-group` |
| --no-cache sets cache false; an unvalued flag becomes true | `mri-C04` |
| Repeated values accumulate into an ordered array | `mri-C05` |
| -- stops option parsing and retains subsequent tokens literally in _ | `mri-C06`, `mri-X02` |

## mri-options

| Functionality | Executed cases |
| --- | --- |
| String declarations preserve numeric text and produce empty string for a valueless flag | `mri-C07` |
| Boolean declarations parse literal false/true and put other consumed text back into positionals | `mri-C08`, `mri-B-boolean-alias-type` |
| Alias values mirror their canonical key; declared string type applies through an alias | `mri-C09`, `mri-X01` |
| Defaults fill absent flags and string/boolean defaults establish parsing types | `mri-C10`, `mri-X03` |
| With alias and unknown configured, first unknown flag invokes callback with flag spelling, returns callback result and stops | `mri-C11`, `mri-B-unknown-negated` |

## Outside the bounded scope

Nested or dotted option structures, minimist and yargs extensions, malicious property names, options mutation and reuse, unusual empty assignments, and performance.

## Findings

- **Pinned implementation defect.** Historical `mri-X01` interleaves a short alias and its canonical flag, requiring the repeated values `[2, 3]` to appear at all three names. The pinned original mirrors one alias value over the accumulated result, producing scalar `2` for every name. The repetition and alias entries together require ordered accumulation and mirrored values.
