# Final independent library audit

All 202 protected entries in the 20 selected bundles map to at least one of 404 registered cases. The seven rebuilt candidates passed all 25 registered supplemental cases on fresh extraction, including the cases that failed the prior reconstructions. They also passed all ten decided independent probes. The audit reproduced one additional pinned-original defect in tinydate and records five diagnostic probes on unresolved compatibility boundaries.

The audit verified the 20 selected bundle manifests, the 20 candidate archive digests and frozen file manifests, and the 20 pinned-original archive digests against the recorded baselines. The targeted runs loaded seven rebuilt candidates and their pinned originals from fresh extractions using Node v26.13.0. The thirteen unchanged candidates were checked against their prior independent findings and case metadata. Consolidated engine execution is recorded separately under the final-pass directories. No qualitative judge ran in this audit.

## Registered breadth and prior findings

The baseline column counts decided cases against the pinned original. The selected artifacts use suite version 2 except tinydate, which uses version 3. See [the entry-to-case map and raw results](results.json) for individual assertions and baseline departures.

| Library | Frozen iteration | Protected entries | Pinned baseline | Review conclusion |
| --- | ---: | ---: | ---: | --- |
| clsx | 1 | 10 | 17/18 | Recursive terms, ordering, spacing and empty-key data are tested. Whether inherited enumerable keys count remains unspecified. |
| dequal | 1 | 10 | 19/21 | Structural matching, one-to-one unordered contents and bytes are tested. Pinned failures for ordinary constructor keys and absent Map keys with undefined values remain visible. Invalid Date equality is unspecified. |
| dlv | 2 | 10 | 17/20 | Empty-path exact root identity now passes, including undefined with an explicit fallback. The pinned original still disagrees on falsy primitive lookups. |
| dset | 2 | 10 | 18/19 | Both numeric and canonical decimal paths beyond the safe range now select arrays. Null intermediate replacement remains a pinned-original departure. |
| flattie | 2 | 10 | 19/21 | Both own data-key regressions now pass. Sparse arrays, custom glue and empty-prefix composition were also exercised. Extra named array properties remain unspecified. |
| klona | 2 | 10 | 18/20 | Mutable RegExp lastIndex and own enumerable data keys on arrays now clone independently. Cross-realm built-ins remain an open scope boundary. |
| mitt | 1 | 10 | 19/19 | Duplicates, detached use, wildcard delivery and dispatch mutation are exercised. The earlier review reported no clear failure. Wildcard registration mutation timing is explicitly excluded. |
| mri | 1 | 11 | 20/23 | Aliases, repetitions and boolean pushback expose three pinned departures. Unknown-callback spelling and negative following tokens remain open. |
| obj-str | 1 | 9 | 17/18 | Inherited enumeration, literal empty keys and spacing are exercised. The pinned original drops a leading empty key. |
| p-limit | 1 | 9 | 19/19 | Shared capacity, resize rejection recovery, repeated clear and reuse are exercised. The earlier review reported no clear failure. |
| p-map | 1 | 10 | 21/21 | Promised async inputs, bounds, skip and error ordering are exercised. Source iterator cleanup after mapper failure remains unspecified. |
| p-retry | 3 | 11 | 24/24 | Terminal TypeError hook fields and zero-delay overflow now pass. An independent asynchronous gate verified that terminal rejection waits for the hook. |
| p-timeout | 2 | 11 | 21/21 | Abort precedence and observation of a losing rejection now pass. A strict-process probe also delayed the input rejection until after wrapper rejection. |
| qss | 1 | 10 | 20/20 | Encoding, repeated pairs, mixed scalar decoding and malformed escapes are tested. Undefined array entries and numeric text grammar remain open. |
| quick-lru | 1 | 10 | 20/20 | Refresh, expiry callbacks, eviction and reuse are exercised. The sign of an overdue remaining duration remains unspecified. |
| regexparam | 1 | 11 | 21/21 | Route boundaries, suffixes, optional segments, wildcards and injection are tested. Optional named parameters combined with suffixes remain unspecified. |
| rosetta | 1 | 11 | 20/20 | Locale state, live table identity, shallow merging, callbacks and template misses are exercised. Single-braced text remains unspecified. |
| templite | 1 | 10 | 19/19 | Unicode paths, sparse indices, missing values and string coercion are exercised. Symbol conversion remains unspecified. |
| tinydate | 2 | 10 | 18/21 | Unknown inherited-name tokens and lone closing braces now pass. Version 3 records the new year 1001 case, which the candidate passes. Punctuation-only brace grammar remains unspecified. |
| yocto-queue | 1 | 9 | 19/19 | An interleaved queue model, partial drain and independent readers are exercised. The earlier review reported no clear failure. |

## Additional executed evidence

| Case | Goal or entry | Frozen candidate | Pinned original | Scenario |
| --- | --- | --- | --- | --- |
| A01 | `dlv-core#array-path` | pass | pass | Frozen input and frozen path combine an empty key, numeric index and literal dotted key. |
| A02 | `dset-core#arrays` | pass | pass | Numeric and string keys at the array-index ceiling and above the safe-integer ceiling select arrays while preserving the assigned reference and unrelated sibling. |
| A03 | `flattie-core#glue`, `#holes` | pass | pass | Frozen sparse input, empty path parts, function identity and slash glue compose with both nullish options. |
| A05 | `klona-core#typed-array` | pass | pass | Copies the raw bytes of negative zero and a noncanonical NaN into independent backing storage. |
| A07 | `p-timeout-abort#abort` | pass | pass | A native input rejection after an already-aborted wrapper has rejected remains handled under strict Node process semantics. |
| A08 | `p-timeout-cancel#cancel`, `p-timeout-fallback#fallback` | pass | pass | A throwing fallback preserves its original error and the timed-out input is cancelled once. |
| A10 | `tinydate-format#date-tokens` | pass | fail | Year 1001 renders with YY=01. The pinned original renders YY=99. Version 3 registers this as tinydate-R06. |
| A11 | `tinydate-custom#custom-token` | pass | pass | Explicit custom `toString` is honored and surrounding literal and stock tokens render together. |
| A13 | `p-retry-hook#hook`, `p-retry-type-error#type-error` | pass | pass | The terminal TypeError is reported once with the exact context and awaits an asynchronous hook before rejecting by identity. The registered R02 uses a synchronous hook. |
| A14 | `p-retry-retry#retry`, `p-retry-hook#hook` | pass | pass | Positive delays increase by factor 2, stop at a cap, and the subsequent attempts wait through the schedule. |

For tinydate, the bundle explicitly excludes years outside 1000–9999. No goal change was required to register year 1001. Every version 2 case is retained. The candidate passed all 21 version 3 cases and the pinned original passed 18. [Version 3 suite](../suites-v3/tinydate/coverage.md) · [Candidate results](tinydate-v3-candidate.json)

## Diagnostic differences outside decided gates

| Case | Observation | Classification |
| --- | --- | --- |
| A04 | flattie emits the extra enumerable `input.tag.label` key of a decorated array. The pinned original traverses only the array index. | The goals describe both string keys and array indices, without deciding which extra array properties to include. |
| A06 | klona returns objects with Date and Map prototypes but missing built-in internal slots for Node VM values. Invoking native Date and Map methods throws TypeError. The pinned original preserves usable Date and Map values. | Real compatibility difference. The goal names Date and Map, while the suite and bundle leave cross-realm inputs unaddressed. An explicit scope decision would settle whether this is a required repair. |
| A09 | A p-timeout fallback that synchronously aborts the signal returns the fallback value on the candidate and the abort reason on the original. | The individual abort and fallback contracts leave this reentrant ordering unspecified. The earlier input-cancel-on-abort divergence also remains outside the timeout-specific cancel contract. |
| A12 | tinydate throws on a punctuation-only brace pair. The original preserves it verbatim. | Prior ambiguity reproduced. The recognized-token grammar remains unspecified. |
| A15 | Both p-retry implementations remain pending after abort until the pending attempt settles, then reject with the signal reason rather than returning late success. | The explicit signal entry covers the pre-aborted case. The earlier late-success divergence no longer reproduced here, and prompt in-flight rejection is unspecified. |

The narrow evidence gaps above concern product contracts and assertions. The tinydate addition requires neither a goal rewrite nor an engine change. The supplementary async terminal-hook and post-abort rejection probes demonstrate existing contracts directly. Metadata inspection also found that flattie’s scalar own-data-key supplemental case is registered under `nested`, while the refined example appears under `leaves`. Both entries have direct cases and the aggregate remains gated, but individual claim attribution could be more precise in a future suite revision.

## Reproduction

Run from the repository root with Python 3.9+ and Node 22+ on PATH. The runner resolves suite metadata, validates archive digests, and records the registered supplemental cases plus independent probes. It extracts rebuilt artifacts into disposable directories and repeats diagnostic or failing observations in isolated processes. The saved results include temporary command paths. Re-running the script creates new directories.

```sh
python3 docs/testbed/context-validation/final-library-review/run.py
python3 docs/testbed/context-validation/final-library-review/run.py p-retry p-timeout tinydate
```

[Pre-inspection plan](plan.md) · [Probe source](probes.mjs) · [Raw results](results.json)
