# Goal authoring audit

The next library change should let `compatibilitySlice` take an ordered list of existing goal definitions. The next experiment should give builders concrete examples of the decisions they most often miss. The first change has a measurable adoption benefit. The second needs a build comparison to establish its value.

## Coverage and method

I read the maintained builder inputs for all 28 registered projects and inspected their suite manifests, covering 203 goal definitions, 276 acceptance entries and 676 registered case rows across profiles. I loaded Agrestic's 38 project goals, which contain another 144 entries. I surveyed the archived JSON goal bundles and used the five standalone projects and published repair findings as additional evidence. Counts below use maintained definitions once per project. Archived copies and successive repairs contribute examples without increasing the adoption counts. The audit compared definitions in memory and inspected recorded outcomes. It did not run fresh builders. [Registry](../../testbed/registry.json) · [Agrestic goals](../../goals/index.ts) · [Archive index](README.md)

## 1. Let a compatibility slice adopt existing goals

I reconstructed each charter from its project, README scope, owner, next review, focus and behaviors. I compared the ordered goal array and submission manifest with the checked-in JSON, including the acceptance text, context and delegation. Here is the complete maintained inventory.

| Bundle shape | Projects | Smallest useful change |
| --- | --- | --- |
| Current shorthand reproduces the bundle exactly | p-map, p-limit, quick-lru | p-map is already migrated. The other two can use the same shorthand. |
| One entry per goal, with a distinct summary and detailed requirement in some entries | p-retry, p-timeout, yocto-queue | Preserve both strings. Four entries across these three projects need this. |
| One or more multi-entry goals under the shared charter | clsx, dequal, dlv, dset, excalidraw, flattie, klona, mitt, mri, obj-str, qss, redis, regexparam, ripgrep, rosetta, templite, tinydate | Keep each existing goal ID, statement and keyed acceptance map. Attach context at the goal level. |
| Standalone multi-entry goal | durable-queue, incremental-build, parser-formatter, stateful-service, task-app | Use `demonstratedGoal` directly. Each already has its own scope and ten entries. |

In a second comparison I retained each behavior goal's exact `id`, `statement` and `acceptance`, and generated its owner, review, hold, measure, context and contribution relationship. The resulting goal arrays and submission manifests were structurally equal for **all 23 chartered projects**. The experiment establishes semantic JSON equality, including array order. The checked-in p-map regression also checks byte order and formatting. [Current implementation](../../src/stdlib.ts) · [p-map regression](../../scripts/testbed/stdlib.test.ts)

I'd keep the string shorthand and offer one alternative, `goals: [{ id, statement, acceptance }]`. For example, regexparam would supply two elements, `regexparam-parse` with eight entries and `regexparam-inject` with three. Existing references such as `regexparam-parse#loose-boundary` would continue to identify the same requirement. For a single-entry goal the author could still take the statement from its entry. The four exceptions are `p-retry-retry#retry`, `p-retry-hook#hook`, `p-timeout-abort#abort` and `yocto-queue-retained-storage#retained-storage`. Those details capture real timing, rejection and storage boundaries. [regexparam](../../testbed/projects/regexparam/goals/goals.json) · [p-timeout](../../testbed/projects/p-timeout/goals/goals.json) · [yocto-queue](../../testbed/projects/yocto-queue/goals/goals.json)

## 2. Give each builder contract one editable home

Durable Queue and Incremental Build each contain their **entire requirements README** in the goal's statement. All 23 chartered READMEs repeat a paragraph explaining how to interpret the reconstruction context. The cost surfaced in obj-str, where correcting “own-key order” required coordinated edits to the focus, delegation rationale and README. Rosetta had a similar ambiguity around “locale fallback.” [Durable Queue](../../testbed/projects/durable-queue/goals/README.md) · [Incremental Build](../../testbed/projects/incremental-build/goals/README.md) · [Recorded corrections](context-validation/goal-refinements.md)

Let authors write the public entry point, scope, exclusions and project-specific requirements once. Generate the repeated parts of the **builder README** from the same inputs as the JSON. Preserve the familiar self-contained bundle. Keep long grammar, protocol and interaction descriptions in natural language where a reader needs them. For Node packages, an optional shared section could describe the runtime, module format, exports and build step. The project still supplies its dependency policy and actual export signatures. Agrestic itself can reuse export and package checks from `api.surface` and `publishable`, with its required names supplied locally. [Regexparam builder README](../../testbed/projects/regexparam/goals/README.md) · [Parser grammar](../../testbed/projects/parser-formatter/goals/README.md) · [API surface](../../goals/api-surface.ts) · [Publishable package](../../goals/publishable.ts)

## 3. Give acceptance entries optional examples

Use a small example table per entry when it eliminates a plausible wrong implementation. Columns can vary with the operation. For a lookup they might be input, path, fallback and result. For a stateful operation they might be starting state, action, observable result and committed effects. Publish author-selected examples to builders alongside the rule. Keep independently authored probes and held-out expectations in validation.

| Pattern | Where it recurs | What the example must say |
| --- | --- | --- |
| Identity, missing values and ownership | dlv, dset, flattie, klona, dequal, mitt, Agrestic records | Is the property absent or present with an undefined value? Is the returned object the original, a copy, or a detached snapshot? dlv returns its original root on an empty path even when that root is undefined and a fallback was supplied. |
| Async ordering and precedence | p-map, p-limit, p-retry, p-timeout, Ninja | Specify invocation order, result order, which error wins and what happens to other work. In p-timeout, an already-aborted signal wins and a later rejection of the input must still be observed. |
| Conditional writes and recovery | Agrestic submit/claims/Git store, Stateful Service, Durable Queue, Incremental Build, Redis, Kanboard | Name the competing operations, the winner's response, what must persist and what may still be written on refusal. A rejected Agrestic submit can append a record. A failed service write leaves its idempotency key available. |
| Work as data grows | Agrestic code.cost and graph, yocto-queue, Incremental Build, Ninja | State what grows, what stays fixed and what the caller observes. Constant queue occupancy under churn tests retained storage. A deep dependency chain tests traversal. These call for different evidence. |

The archive records first-build failures followed by explicit boundary examples for dlv, Redis, Excalidraw and others. That makes examples a good experiment. A generic switch such as `atomic: true` or `idempotent: true` would erase some of the very decisions the examples need to expose. [Goal refinements](context-validation/goal-refinements.md) · [Submit](../../goals/submit.ts) · [Service failures](../../testbed/projects/stateful-service/goals/goals.json) · [Queue churn](../../testbed/projects/yocto-queue/validation/maintenance-cases.json) · [Ninja repair comparison](standalone-paired-repairs-v1/REPORT.md)

## 4. Share how to observe an outcome in the harness

Three harness fixtures have plausible second users. A CLI fixture can capture argv, stdin, files, stdout, stderr and exit status for ripgrep, jq and Ninja. A TCP transcript fixture can replay fragmented writes, pipelined requests and multiple clients for Redis and Memcached. A browser fixture can perform a user action, then inspect focus, painted output or persisted state for Excalidraw, Task App, Mermaid and Kanboard. Projects supply the protocol bytes, expected stream content or visible outcome. Existing validators already implement parts of these fixtures. Start by extracting an adapter shared by two projects and comparing its results against both existing suites. [ripgrep](../../testbed/projects/ripgrep/goals/goals.json) · [jq](standalone-5-v15/projects/jq/goals/goals.json) · [Memcached](standalone-5-v15/projects/memcached/goals/goals.json) · [Browser and protocol repairs](compatibility-repairs/README.md)

The Mermaid case shows why the observation matters. A shortcut edge label existed in the diagram, yet hiding it changed no painted pixels. The Kanboard cases show why a scope decision matters too. Exact integer ID echo was adjudicated as required, while two other observed protocol differences were ambiguous. Reuse the harness's existing scope decisions when surfacing examples for builders. An observation alone should never silently add a binding goal. [Scope decisions and observed failures](scope-ledger-migration-v1/README.md)

## 5. Simplify Agrestic's own definitions first where defaults already exist

| Existing goals | Recommendation |
| --- | --- |
| Ten demonstrated engine goals, 109 acceptance entries | Let `demonstratedGoal` compose with the existing `goal.with` defaults for owner and review. A declaration such as `owned(demonstratedGoal({ id, statement, acceptance }))` is the desired authoring shape. Today the helper's input requires an owner. Use `claims` and `submit` as pilots, and preserve their original IDs, evidence names and resolved lock. |
| Six judged quality goals | Share the reviewer, rubric-file convention and five-point scale structure. Each goal keeps its score descriptions. A 3 for scaling cost means something different from a 3 for contract fidelity. |
| Five delivery phases | Four repeat the same predecessor in `dependsOn` and a review event and start in `waiting`. A small local milestone helper could derive those fields. The four-week pilot criteria, telemetry and other completion requirements belong to the phase. |
| Six other measured goals, eight principles, `code.story`, `ts.package` and the project root | The package checks have concrete reuse candidates. Keep the short principles, objectives and composition roots directly readable. Their declarations already make purpose and policy visible. |

[Shared defaults](../../goals/define.ts) · [Claims](../../goals/claims.ts) · [Quality criteria](../../goals/code-fidelity.ts) · [Scaling criteria](../../goals/code-cost.ts) · [Phases](../../goals/phases.ts) · [Policy composition](../../goals/ts-package.ts)

## Suggested order

1. Add the grouped-goal input. Pilot it on regexparam and p-timeout, exercising both grouping and a detailed single entry. Compare complete expanded bundles, submission manifests, acceptance references and independent validation.
2. Render the repeated builder instructions from the same declaration. Use obj-str to check that a single focus edit reaches every intended occurrence and Durable Queue to check that every original requirement reaches the builder.
3. Try boundary examples on a pure function and a stateful operation. Compare fresh builds against the same frozen independent cases, and record first-build failures and repair counts. The earlier regexparam pilot required two repairs in both arms, so a shorter input alone is insufficient evidence of easier implementation. [Matched pilot](matched-comparison/PILOT.md)
