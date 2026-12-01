# Driving the engine from a harness

mnmx is headless. A harness (a CI job, an agent loop, a bot) owns attention
and execution; the engine owns goals, evidence and history. A project can call
the API directly or expose its harness through the optional
[`mnmx` CLI](cli.md). The CLI loads project configuration and calls the
same engine methods; it does not schedule or run an agent. The harness makes
three calls.

```typescript
import { Engine, GitStore, KeyRing, ed25519Signer, attest } from "@mnmx/engine";
import goals from "./goals/index.ts"; // the goal files in force at the base revision

const trust = new KeyRing()
  .add("engine:checkout", ENGINE_PUBLIC_KEY) // the engine co-signs every record; its key is verified like any other
  .add("runner:ci", RUNNER_PUBLIC_KEY)
  .add("op:ana", ANA_PUBLIC_KEY);
const engine = new Engine({ goals, store: new GitStore("/srv/checkout.git"), signer: engineSigner, trust });
```

Identities that outlive a session, such as the engine and the runner, keep
their keys: `ed25519Signer(id, privateKeyPem)` loads a kept key, and
`ed25519Signer(id)` makes a fresh one, returning both halves to keep. An agent
uses a fresh key per session.

The trust ring is the only authority on who exists. The accountable person on
every record must be in it, so an agent cannot act on behalf of a name it made
up, and every chain the engine reads is verified against it, both signatures
on every record, before anything is believed. A chain that does not verify is
a `ChainError`, not a view.

## Compose an existing catalog for a deliverable

Projects with JavaScript goal definitions can compose a hierarchy in memory through `composeProjectGoals` from `@mnmx/engine/project`. Each layer supplies a project name, its local goal definitions, and its outcome goal ID. Supply layers from root to leaf. These names identify where direction originated, so they can be stable names such as `AntFarm`, `Marketing`, and `Trailer`. The root can omit its outcome.

The AntFarm example takes an existing product catalog and adds two definitions. The campaign requires gameplay evidence for its claims. The trailer requires a script, recorded scenes and an independently reviewed cut. Product goals retain their statements, criteria and owners. [Example definitions](../examples/antfarm-trailer.mjs)

For a project that already exports a `loadGoals(api)` function, copy the example module beside the project's critique config and use it like this. Set `source` to the directory containing the deliverable.

```js
import * as api from '@mnmx/engine';
import {loadGoals} from './mnmx.config.mjs';
import {trailerProject} from './antfarm-trailer.mjs';

const project = trailerProject(await loadGoals(api));
const leaf = project.lineage.at(-1);
if (!project.active) throw Error('This trailer or an ancestor is closed to work.');
export default {
  version: 1,
  source: './Trailer',
  goals: project.goals,
  direction: project.direction,
  localGoalIds: leaf.goalIds,
  outcome: leaf.outcome,
  goal: leaf.outcome,
};
```

Run `mnmx-harness critique critique.config.mjs --budget 1` to review the deliverable. The reviewer receives inherited direction while the selected goal supplies the local acceptance criteria. An existing engine adapter can also construct its engine with `project.goals` to evaluate inherited mechanical policy. Composition requires only loaded goals. The initialized CLI adds filesystem discovery, Git worktrees, and shared claims. [Initialized subprojects](cli.md#give-a-subproject-its-own-outcome)

## read

```typescript
const view = await engine.read("checkout");
view.summary;        // "checkout [active] statement only — The checkout service ships."
view.obligations;    // every bound in force, with the goal whose bound binds
view.dependencies;   // { satisfied, prerequisites: [{ goal, state }] }
view.certification;  // certified | stale | failing | overridden | uncertified
await engine.due();  // goals whose timed review has come, a land's expectation included
```

## check

Before doing the expensive work, the harness asks what would happen. The
candidate state is the change landed on the current head; evidence must be
about exactly that state and attested by someone other than the submitter. The
candidate depends only on head, base and change, so the hash the runner attests
is the one submit computes, however much later it runs.

```typescript
const base = await store.head("main");
const change = "<commit sha made on base>";
const candidate = await store.candidate("main", base, base, change);

const inputs = [
  attest(runnerSigner, { name: "artifact:coverage.changed", subject: candidate, content: coverageReport }),
  attest(runnerSigner, { name: "artifact:licenses", subject: candidate, content: licensesFound }),
];
const preview = await engine.check({ requestId, goal: "checkout", base, change, actor, onBehalfOf: "op:ana", why, inputs });
preview.verdict; // pass | fail | unknown — unknown never passes
preview.blocks;  // ["coverage: artifact:coverage.changed@2 % fail (82) — 82 is below min 85"]
preview.dependencies; // readiness per target goal
```

Eligibility gates run before candidate preparation, as they do in `submit`.
If dependencies, a repair freeze or claim authority block the request, `check`
reports those blocks with `candidate: null`, `results: []` and
`rejectedInputs: []`. It still validates accountability, but does not prepare
the change or evaluate its holds until eligibility passes.

A goal that holds on `demonstrated` reads which of its acceptance entries
passing tests reference. The repository runner recognizes `goal#entry` in test
titles. A test may reference several entries, and several tests may collectively
cover one entry; untagged supporting tests are allowed. Unknown references are
reported as faults. An entry referenced by a failing test is not credited by a
passing test in the same run.

The runner attests one input per goal, named `acceptanceInput(goal.id)`, with
content `{ demonstrated: entryIds }`. The measure counts entries missing from
that list. This is mechanical traceability, not a coverage proof: review the
suite's actual assertions and important failure paths collectively. Mutation
testing or other fault injection may help assess risk but is not mandatory.

## submit

The only write. Submits to the same goals queue, so each is measured against
the head it lands on; if the head moved, the evidence no longer describes the
candidate and the verdict is unknown until the runner re-attests.

```typescript
const outcome = await engine.submit({ requestId, goal: "checkout", base, change, actor, onBehalfOf: "op:ana", why, inputs, scope, expect });
if (outcome.kind === "reject") console.log(outcome.reasons);
else console.log(outcome.head, outcome.records);
```

A land is one store write: the head moves, every target's record is appended
and the claim the submit completes is released together, or nothing happens.
Repeating a request id returns the recorded result, rejections included, even
when separate engine instances submit it concurrently. Each attempt compares
the target chains with the tips it read before deciding; contention restarts
the decision and checks for an existing outcome again. A
change that edits goal files is checked against the goals in force before it;
after it lands, call `engine.reload(newGoals)` and the new rules apply to later
changes only. An operation keeps the policy snapshot it had when called,
including while waiting in the submit queue or for store I/O; a reload affects
subsequent calls.

The engine detaches and freezes goal data when constructed or reloaded, and
freezes resolved policy before caching it. Editing the original goal objects or
a returned view cannot change the active policy or its lock. Keep your authoring
objects, edit or replace them, and call `reload` to adopt the change; graph getters
return snapshots rather than the original object identities.

Policy data uses primitives, arrays and plain objects with enumerable data
properties. Maps, dates, class instances, accessors, hidden properties, symbol
keys and cycles are refused with `GoalError` at ingestion. Express these values
as plain data. Measure callbacks remain trusted executable code: they must be
pure, and captured configuration must stay stable for the lifetime of an operation
using that policy. A snapshot cannot isolate changes to a function's closure.

An override's initial result and its replay both reconstruct the complete repair
goal from signed record fields, including its original owner and expiry. Reopening
the engine or reloading policy does not change that historical outcome. For a
multi-goal request, result records follow the requested target order.

## Around the three calls

- `claim`, `checkpoint`, `release` plan work and let another run resume it.
- `observe` re-checks an unchanged head against today's lock.
- `judge` records a score from a goal's judge agent or an operator.
- `series` and `signals` read trajectories, velocity, gaps, noise bands, ratchet
  proposals, friction, sizing, calibration and follow-ups out of the records;
  `signals(goal).rollup` lists the goals serving it that need attention.
- `lockfile` resolves what goes in `mnmx.lock`; `loosenings` diffs two
  resolutions, or two lockfile entries, and `engine.loosenings` two goal sets.
- Use `store.input(id)` with a record's input reference to replay a verdict.
  `attestationId(envelope)` gives the signed envelope's address, and
  `envelope.hash` gives the digest of its payload. Existing Git ledgers still
  resolve their legacy payload-hash references through the original refs.

Claim acquisition and its signed record also commit together. A signing or
store-write failure leaves neither a claim nor a claim record. Checkpoints
verify the claim token in the same transaction as their record append, so a
released or replaced claim cannot authorize a later checkpoint.

Custom `Store` implementations must implement `prepareClaim`, which returns a
lock token without acquiring the claim, and support the `claim` and
`verify-claim` write operations atomically with other writes. The Git store may
prepare unreachable objects at this stage; only the ref transaction acquires
authority. The existing low-level `store.claim` method remains available, but
harnesses should use `engine.claim` for audited acquisition.

## Dependencies

Use `serves` for shared purpose and `dependsOn` for prerequisites:

```typescript
const define = goal.with({ owner: "op:builder", nextReview: { on: "review" } });
const goals = [
  define({ id: "house", statement: "The house is complete." }),
  define({ id: "frame", statement: "The framing is complete.", serves: ["house"] }),
  define({
    id: "plumbing",
    statement: "The plumbing is installed.",
    serves: ["house"],
    dependsOn: ["frame"],
    workspace: "main",
    state: "active",
    nextReview: { on: "frame finished" },
  }),
];
// Load these definitions into an engine whose trust ring includes op:builder.
engine.reload(goals);
const before = await engine.read("plumbing");
before.dependencies;
// { satisfied: false, prerequisites: [{ goal: "frame", state: "active" }] }

// Once its owner declares framing complete, persist that change to the goal
// files through the normal governed workflow, then load the new definitions.
engine.reload(goals.map((g) => g.id === "frame" ? { ...g, state: "finished" } : g));
const claim = await engine.claim({
  goal: "plumbing", scope: "pipes", actor: builderSigner,
  estimate: "one day", expects: "water flows", why: "install plumbing",
});
// After doing the work privately, submit with scope: "pipes" and a new requestId.
```

Import `goal` from `@mnmx/engine`. Omitted `dependsOn` means no
prerequisites. Lists must contain distinct valid goal ids; the loaded graph
refuses missing goals and cycles. `engine.graph.dependencies(id)` and
`engine.graph.dependents(id)` expose direct links in either direction.
Readiness lists use exact goal-id order (UTF-16 code units), independent of
locale or declaration order, including for distinct Unicode ids.

All explicit prerequisites must be `finished`; neither `stopped` nor a passing
measurement substitutes for that declaration. Claims fail with `GoalError`
before preparing or writing a claim if any prerequisite is unfinished.
`check` returns `fail` with blocks such as
`plumbing: prerequisite frame is active; requires finished`. `submit` records
those blocks without landing or releasing claims. Every target in a multi-goal
submission must qualify independently; a prerequisite included in the same
submission does not count as finished. Hold overrides cannot bypass this gate.
Invalid lifecycle states are refused when defining or loading goals; raw goals
must include a valid state, while `goal()` defaults an omitted state to active.

Readiness describes prerequisites only: it does not promise claim availability
or passing holds. The declared lifecycle stays unchanged, so waiting or blocked
goals still need an explicit transition to active before claiming. Reopening a
prerequisite blocks later claims and submissions, including submissions under
an existing claim; checkpoint and release remain available. Reads, observations,
judgments and review queries remain available too. Only direct prerequisites
are checked: reopening the foundation does not override framing's completion
unless framing is also reopened.

Reload changes subsequent calls. Calls already running or queued keep the
dependency states captured when called, including through retries. A previous
claim does not exempt a later submission. Replaying a rejected request id returns
the original rejection even after prerequisites finish; use a new id for a new
attempt.

`DependencyReadiness` and `DependencyStatus` are exported types. Claims and
submission outcomes for goals with prerequisites carry signed
`dependencies: [{ goal, state }]` metadata containing the states evaluated.
The field is omitted for other goals. Existing records need no migration.
Dependency changes do not alter obligation locks, certification, or the
hold-only `loosenings()` diff; inspect readiness separately. No scheduler or
automatic completion transition runs inside the engine.

## Record snapshots

Records returned by signing and engine calls are detached, recursively frozen
snapshots. Make a copy for annotations rather than mutating a signed record.
Persisted records are shape-checked before entering verified history; each
record kind requires its corresponding payload. Existing valid records keep
their original JSON layout and hashes; new dependency metadata is optional.

### Series selection and history cost

`engine.series(goal, measure)` defaults to the goal's current quantity version
and unit, including after `reload`. Explicit selectors can request an older
identity. The standalone `series(records, measure)` and `noiseBand` helpers
select the latest matching version and refuse an ambiguous unit; pass `unit`
when the same input/version has several units. Forecasts return no range when
the target is already met or both endpoints round to the same timestamp.

The engine rebuilds current-state indexes from verified chains on first use.
Later reads verify and index only extensions, serialized per goal so concurrent
readers cannot append a suffix twice. Certification, request replay, review,
repair authorization and self-scoring checks use those indexes. Each operation
checks the store's tip; external appends are incorporated on the next access,
and a chain that no longer extends the verified prefix is refused. Goal reloads
clear resolutions; indexes contain record facts, so current definitions are
applied when reading them. Reopening rebuilds the same indexes from the store.

Warm current-state work depends on new records, relevant open overrides, active
claims and the goals involved, rather than the retained historical prefix. Git
reads traverse batches of at most 32 commits and stop at the verified record.
Explicit `records`, series and signals still read historical data; their output
and statistical analysis have different costs. A signals calculation reuses
each aggregate history within that call. Override repairs remain scoped to the
same goal chain, and review deadlines come from the goal's own history.
The indexes retain history and
lookup entries in memory, trading space proportional to history for bounded
current-state lookups.

## Reusing a judge

Define an `agent({ id, model, prompt })` in its own module and import it into
multiple goals as `judge`. Each goal supplies `criteria: { prompt, scale }`.
The judge prompt describes how to evaluate; the criteria prompt is the goal's
rubric. Prompt paths are resolved by the harness relative to its goal package.

For each evaluation, give the runner the project at the exact subject head,
the judge prompt, and the selected goal's statement, acceptance entries, criteria prompt and scale.
Record its score and supporting evidence/remaining gaps as `why`:

```typescript
const selected = engine.graph.get("errors.humane");
await engine.judge({
  goal: selected.id,
  requestId,
  subject,
  actor: judgeRunner,
  onBehalfOf: "op:ana",
  judge: judgeIdentity(selected.judge!, judgeDefinitionRevision),
  score,
  why,
});
```

Import `judgeIdentity` from `@mnmx/engine`. The definition revision identifies
the shared judge, not the goal. The harness supplies this revision; the engine
checks the judge id and the goal's scale, but does not verify git provenance or
execute a model. Operators omit `judge` to record their own assessment.

Migration: add an `id` to each judge definition, move its goal-specific `prompt`
and `scale` into the goal's `criteria`, and give the judge a general evaluation
prompt. Replace `judgeIdentity(goal, rev)` with `judgeIdentity(goal.judge!, rev)`.
Historical judgment records remain readable under their original identities.

## Inherited organizational context

A goal's optional `context` names one `parent`, independent of `serves`,
`governedBy` and `dependsOn`. `engine.context(id)` and `read(id).context` expose
its effective context; `check` includes `contexts` per enabled target.
`engine.contextChanges(nextGoals)` returns before/after snapshots for review.

Declare ordered `groups: [{ id, priorities: [{ goal, scope }] }]` at a node.
New priorities have that node as their scope; inherited scopes remain unchanged.
Company profitability therefore remains a company objective, not a requirement
that each research project make money. Groups introduced by a child append after
inherited groups. These priorities guide the harness and never score or gate work.

A parent can issue `grants: [{ id, group: { goal, id }, to: { goal, owner },
because, redelegate: false }]` to a direct child with the named current owner.
That child may declare `adjustments: [{ group, using: { goal, id }, priorities,
because }]`. The adjustment replaces that group's contents in place, retaining
inherited entries or introducing locally scoped objectives that serve an old
objective. It cannot change other groups. Descendants inherit the resulting
priorities, not permission to change them. Redelegation requires explicit
permission, and cannot extend authority to another group. Revocation or ownership
changes must update dependent adjustments in the same valid reload.

`context.obligations` names policy goals whose resolved holds apply throughout
the context subtree. These protected floors can tighten but cannot weaken or be
bypassed by break-glass. A parent's other holds and targets are not implicitly
inherited. Existing `governedBy` policies keep their ordinary behavior. Removing
the last context protector is reported by `loosenings()` even if an ordinary
policy retains the same numeric limit, because break-glass becomes available
again. When several protected floors share a measure, the tighter bound retains
its authority; adding a weaker floor does not relabel it.

Each enabled goal's records carry a signed context snapshot, including objective
intent, grants, adjustments and protected policy descriptions. The separate
context hash changes when intent or priority order changes; only changes to
mechanical obligations affect certification locks. Calls keep their captured
context across awaits and retries. Replay returns the original recorded context.

The trusted harness controls which definitions are loaded. Declared owners and
rationales are not cryptographic approval: repository review and existing approval
holds authorize definition changes. Budgets require attested aggregate spending
and mechanical holds; the engine does not implement financial accounting or
infer aggregate spending from independent project limits.
