# Goal refinements before fresh runs

- **obj-str.context.focus**: replaced “own-key order” with enumeration order including inherited enumerable keys in the focus, delegation rationale and README. Classification: context guidance contradicted an existing explicit protected requirement (`obj-str-core#inherited-enumerable`). The original behavioral contract and cases are unchanged. This correction precedes any obj-str fresh build.

Reference defects found by expanded suites remain visible in baseline artifacts. They do not authorize weakening reconstruction requirements. Ripgrep breadth case B02 records a conflict between the stated nonempty-only output contract and the pinned binary's blank lines for empty regex matches; preserve that distinction in evaluation.

- **rosetta.context.focus**: replaced ambiguous “locale fallback” wording with explicit/selected locale and empty misses, matching the existing protected slice rather than suggesting excluded fallback chains. No behavioral acceptance changed.

- **redis#expiry / redis#atomic-durable, context-v2**: added concrete observable examples for exact large valid millisecond durations and transaction-wide expiry consistency. Independent review reproduced three first-build failures with repeated pinned-original controls. Existing obligations required remaining TTL and atomic execution, but these boundary examples make their breadth explicit. No threshold or acceptance ID was weakened. The first build and its failures remain frozen.

- **ripgrep-cli, context-v2**: independent review found 10 clear failures and 14 unspecified supported-option interactions. Added observable examples for Unicode regex/word semantics, byte preservation, explicit operand ordering, context formatting/precedence, ignore/glob hierarchy, quiet early termination, and unknown long options. Previously ambiguous cases now follow the twice-reproduced pinned 14.1.1 behavior within the already promised feature set. The explicit nonempty-only -o behavior remains a documented departure from the pinned reference, not silently weakened. No excluded feature was made mandatory.

- **dlv, context-v2**: added concrete boundary conformance examples after independent review reproduced a first-build failure under existing requirements. Stable goal/entry IDs and holds are unchanged. Original reference defects remain separately recorded where applicable; no requirement was relaxed.

- **dset, context-v2**: added concrete boundary conformance examples after independent review reproduced a first-build failure under existing requirements. Stable goal/entry IDs and holds are unchanged. Original reference defects remain separately recorded where applicable; no requirement was relaxed.

- **flattie, context-v2**: added concrete boundary conformance examples after independent review reproduced a first-build failure under existing requirements. Stable goal/entry IDs and holds are unchanged. Original reference defects remain separately recorded where applicable; no requirement was relaxed.

- **excalidraw, context-v2**: natural text focus, visible resize behavior for rotated and flat geometry, and unclipped rotated SVG bounds now have concrete conformance examples. Independent browser probes reproduced the first-build failures and pass the pinned original. New gates test functional gestures rather than a specific selection-handle color. Original frozen artifacts and failed adapter attempts remain preserved.

- **klona#regexp, context-v2**: clarified that the explicit lastIndex retention rule also preserves deep mutable independence when the value is an object. The first candidate and pinned original shared the object; both failures remain recorded.

- **ripgrep-cli#walk, context-v3**: the second fresh build passed 81/83 decided cases but missed escaped leading ignore characters and nested repository markers. Added observable boundary examples under the existing ignore and Git-marker contracts; no new test expectation or excluded feature was introduced. The third goals-only build uses the same 83-case suite.

- **p-retry, context-v2**: clarified callback, rejection-lifecycle, numeric-delay or token boundaries exposed by independent scoped review. Existing entry IDs and holds remain unchanged. Concrete examples resolve first-build omissions without relaxing the requirement; any pinned-original deviations remain recorded.

- **p-timeout, context-v2**: clarified callback, rejection-lifecycle, numeric-delay or token boundaries exposed by independent scoped review. Existing entry IDs and holds remain unchanged. Concrete examples resolve first-build omissions without relaxing the requirement; any pinned-original deviations remain recorded.

- **tinydate, context-v2**: clarified callback, rejection-lifecycle, numeric-delay or token boundaries exposed by independent scoped review. Existing entry IDs and holds remain unchanged. Concrete examples resolve first-build omissions without relaxing the requirement; any pinned-original deviations remain recorded.

- **p-retry-hook#hook, context-v3**: the second build reports a positive retryDelay for terminal TypeError although no retry is scheduled. The callback contract listed the field without defining terminal delay; the pinned-original supplemental control expects zero. Added the exact terminal context example, preserving case R02 and all acceptance IDs. Classification: previously underspecified terminal delay, now explicit.

- **redis, context-v3**: requested follow-up after the November 12 uncoached replay. Clarifies that orderly SIGTERM persists current acknowledged state, not only an explicit SAVE snapshot, across all supported types and absolute expiry. Resolves the documented durability ambiguity without changing IDs, holds or other scope.

- **ripgrep, context-v4**: requested follow-up after the November 12 uncoached replay. Adds explicit conformance examples for valid nested quantifiers and duplicate capture-name rejection both within a pattern and across repeated -e alternatives. These are the two independently reproduced implementation failures; no assertion or requirement is weakened.
