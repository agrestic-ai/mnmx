# Driving the engine from a harness

Agrestic is headless. A harness (a CI job, an agent loop, a bot) owns attention
and execution; the engine owns goals, evidence and history. The harness makes
three calls.

```typescript
import { Engine, GitStore, KeyRing, ed25519Signer, attest } from "@agrestic/engine";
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

## read

```typescript
const view = await engine.read("checkout");
view.summary;        // "checkout [active] statement only — The checkout service ships."
view.obligations;    // every bound in force, with the goal whose bound binds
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
```

A goal that holds on `demonstrated` reads which of its acceptance entries
passing tests name. A test names the one entry it demonstrates in its title as
`goal#entry`; the runner that ran them attests one input per such goal, named
`acceptanceInput(goal.id)`, whose content is `{ demonstrated: entryIds }`. The
measure counts the goal's entries missing from that list. A title that names
several entries, or an entry that does not exist, demonstrates nothing: the
runner leaves it out and reports it as a fault (this repository's runner is
`scripts/runner.ts`).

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
Repeating a request id returns the recorded result, rejections included. A
change that edits goal files is checked against the goals in force before it;
after it lands, call `engine.reload(newGoals)` and the new rules apply to later
changes only.

## Around the three calls

- `claim`, `checkpoint`, `release` plan work and let another run resume it.
- `observe` re-checks an unchanged head against today's lock.
- `judge` records a score from a goal's judge agent or an operator.
- `series` and `signals` read trajectories, velocity, gaps, noise bands, ratchet
  proposals, friction, sizing, calibration and follow-ups out of the records;
  `signals(goal).rollup` lists the goals serving it that need attention.
- `lockfile` resolves what goes in `agrestic.lock`; `loosenings` diffs two
  resolutions, or two lockfile entries, and `engine.loosenings` two goal sets.
- The store keeps every attested input a verdict read, by hash
  (`store.input(hash)`), so a verdict can be re-run from the repository alone.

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

Import `judgeIdentity` from `@agrestic/engine`. The definition revision identifies
the shared judge, not the goal. The harness supplies this revision; the engine
checks the judge id and the goal's scale, but does not verify git provenance or
execute a model. Operators omit `judge` to record their own assessment.

Migration: add an `id` to each judge definition, move its goal-specific `prompt`
and `scale` into the goal's `criteria`, and give the judge a general evaluation
prompt. Replace `judgeIdentity(goal, rev)` with `judgeIdentity(goal.judge!, rev)`.
Historical judgment records remain readable under their original identities.
