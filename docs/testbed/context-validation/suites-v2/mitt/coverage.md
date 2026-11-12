# mitt scoped coverage

All 10 protected acceptance entries have executed cases. The scope comes from the [context-v1 bundle](../../../context-v1/projects/mitt/bundle). Stable assertions and metadata are byte-for-byte copies of the [evaluator](../../../oss-20/projects/mitt/evaluator). Independent assertions and metadata come from the latest preserved [historical iteration](../../../oss-20/projects/mitt/iteration-3). Breadth cases exercise additional inputs under the same entries.

| Suite | Pinned original | Latest historical reconstruction |
| --- | ---: | ---: |
| stable | 10/10 | 10/10 |
| independent | 3/3 | 3/3 |
| breadth | 3/3 | 3/3 |

The original archive was extracted to a temporary directory after its SHA-256 matched the recorded digest. The original adapter loads the pinned TypeScript entry with Node type erasure. Candidate commands import the root `index.js`. Archive and distribution packaging are outside these behavioral counts. See [results](baseline-results.json), [executed commands](baseline-command.log), and [candidate suite configuration](suite-config.json).

## mitt-core

| Functionality | Executed cases |
| --- | --- |
| Synchronous ordered payload delivery | `mitt-C01`, `mitt-X-reentrant` |
| Typed handlers before wildcard | `mitt-C02`, `mitt-X-wildcard-symbol` |
| Support symbol event names | `mitt-C03` |
| Remove one duplicate only | `mitt-C04`, `mitt-X-detached-off`, `mitt-B-duplicate-removal-order` |
| Remove all per type safely | `mitt-C05` |
| Use supplied registration Map | `mitt-C06`, `mitt-B-external-map-updates` |
| Separate emitters and detached methods | `mitt-C07` |
| Snapshot current typed handler list | `mitt-C08` |
| Handler exception stops dispatch | `mitt-C09`, `mitt-B-wildcard-throw` |
| Distinct case and unknown events | `mitt-C10` |

## Outside the bounded scope

TypeScript and distribution builds, manually emitting a wildcard event, asynchronous delivery, invalid handlers, wildcard registration changes during dispatch, and size or performance.

## Findings

- The per-type removal cases exercise delivery after removing registrations. The bundle allows the public Map to omit the key or retain an empty list.

## Version 2 supplemental cases

Version 2 retains the three original suites. The supplemental cases come from the [iteration 1 review](../../runs/mitt/iteration-1/review/report.md). Observations with unresolved scope stay in that review. The [baseline](baseline-results.json) includes a fresh pinned-original supplemental run and the frozen iteration 1 comparison.

| Case | Expected outcome | Frozen iteration 1 | Pinned original |
| --- | --- | --- | --- |
| `mitt-R-externally-mutated-live-list` | Snapshot an active typed handler list when a listener replaces its next entry in the supplied Map’s live array. | pass | pass |
| `mitt-R-same-description-symbols` | Keep different event symbols with identical descriptions separate through registration and removal. | pass | pass |
| `mitt-R-exception-recovery` | Propagate the first dispatch’s exact handler exception and allow a later detached dispatch after removal. | pass | pass |
