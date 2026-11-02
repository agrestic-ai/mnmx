# Driving the engine from a harness

Agrestic is headless. A harness (a CI job, an agent loop, a bot) owns attention
and execution; the engine owns goals, evidence and history. The harness makes
three calls.

```typescript
import { Engine, GitStore, KeyRing, ed25519Signer, attest } from "@agrestic/engine";
import goals from "./goals/index.ts"; // the goal files in force at the base revision

const trust = new KeyRing().add("runner:ci", RUNNER_PUBLIC_KEY).add("op:ana", ANA_PUBLIC_KEY);
const engine = new Engine({ goals, store: new GitStore("/srv/checkout.git"), signer: engineSigner, trust });
```

## read

```typescript
const view = await engine.read("checkout");
view.summary;        // "checkout [active] statement only — The checkout service ships."
view.obligations;    // every bound in force, with the goal whose bound binds
view.certification;  // certified | stale | failing | overridden | uncertified
engine.due();        // goals whose timed review has come
```

## check

Before doing the expensive work, the harness asks what would happen. The
candidate state is the change landed on the current head; evidence must be
about exactly that state and attested by someone other than the submitter.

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

## submit

The only write. Submits to the same goals queue, so each is measured against
the head it lands on; if the head moved, the evidence no longer describes the
candidate and the verdict is unknown until the runner re-attests.

```typescript
const outcome = await engine.submit({ requestId, goal: "checkout", base, change, actor, onBehalfOf: "op:ana", why, inputs, scope, expect });
if (outcome.kind === "reject") console.log(outcome.reasons);
else console.log(outcome.head, outcome.records);
```

Repeating a request id returns the recorded result. A change that edits goal
files is checked against the goals in force before it; after it lands, call
`engine.reload(newGoals)` and the new rules apply to later changes only.

## Around the three calls

- `claim`, `checkpoint`, `release` plan work and let another run resume it.
- `observe` re-checks an unchanged head against today's lock.
- `judge` records a score from a goal's judge agent or an operator.
- `series` and `signals` read trajectories, velocity, gaps, noise bands, ratchet
  proposals, friction, sizing, calibration and follow-ups out of the records.
- `lockfile` writes `agrestic.lock`; `loosenings` diffs two goal sets.
