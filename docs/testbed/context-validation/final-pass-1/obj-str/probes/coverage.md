# obj-str scoped coverage

All 9 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/obj-str/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/obj-str/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/obj-str/iteration-2). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 9/9 | 9/9 |
| independent | 3/3 | 3/3 |
| breadth | 3/3 | 3/3 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The stable baseline uses the original adapter. The other suites load a byte-identical copy of the pinned source entry with an ESM extension. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## obj-str-classes

| Functionality | Executed cases |
| --- | --- |
| Truthy object entries select their keys separated by single spaces | `obj-str-C01` |
| False, zero, negative zero, empty string, null, undefined and NaN entries are excluded | `obj-str-C02` |
| Objects, arrays and functions are truthy; only their entry names appear | `obj-str-C03` |
| Falsey entries do not introduce leading, trailing or duplicate separator spaces | `obj-str-C04` |
| Empty object, null, undefined and booleans return empty string | `obj-str-C05` |
| Class-name keys are emitted literally including hyphens, Unicode and embedded whitespace | `obj-str-C06`, `obj-str-B-literal-key-whitespace` |
| Integer-like keys follow JavaScript enumeration order before other insertion-ordered keys | `obj-str-C07`, `obj-str-X03`, `obj-str-B-own-integer-boundaries` |
| Inherited enumerable keys participate after own keys; non-enumerable and symbol keys are ignored | `obj-str-C08`, `obj-str-X01`, `obj-str-B-hidden-shadow` |
| Serialization leaves input unchanged and repeated calls reflect current truthiness | `obj-str-C09`, `obj-str-X02` |

## Outside the bounded scope

The Babel optimization plugin, recursive arrays, variadic composition, symbol-key serialization, and historical distribution formats.

## Findings

- The behavioral statement and `inherited-enumerable` entry explicitly include inherited enumerable keys. Guidance that describes own-key order alone leaves out that requirement. The behavioral statement and inherited-key checks are the authority for scoped acceptance.

## Version 2 supplemental cases

Version 2 retains the three original suites. The supplemental cases come from the [iteration 1 review](../../runs/obj-str/iteration-1/review/report.md). Observations with unresolved scope stay in that review. The [baseline](baseline-results.json) includes a fresh pinned-original supplemental run and the frozen iteration 1 comparison.

| Case | Expected outcome | Frozen iteration 1 | Pinned original |
| --- | --- | --- | --- |
| `obj-str-R-literal-empty-key` | Emit a truthy literal empty key and single separators between selected terms at the start, middle, and end. | pass | fail |
| `obj-str-R-prototype-depth-and-shadow` | Respect JavaScript enumeration order across multiple prototype levels and suppress shadowed names. | pass | pass |
| `obj-str-R-null-prototype-literal-names` | Serialize ordinary truthy literal keys in a null-prototype dictionary. | pass | pass |
