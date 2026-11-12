# Agrestic

`@agrestic/engine` is a goal and compliance engine for work done by people and
agents together. It keeps goals, evidence and history in git, and decides what
may land: a change lands only when every hold that governs it passes on
attested evidence, and every land, rejection, claim and judgment is a signed
record on the goal's own chain. It is headless. A harness, whether a CI job, an
agent loop or a bot, owns attention and execution and makes three calls:
`read`, `check` and `submit`.

```typescript
import { Engine, GitStore, KeyRing, goal } from "@agrestic/engine";

const coverage = goal({
  id: "coverage",
  statement: "Changed code is covered by tests.",
  owner: "team:checkout",
  hold: { min: 85 }, // gates every submit it governs
  target: 95, // tracked over time; where the ratchet heads
  measure: { from: "artifact:coverage.changed", version: 2, unit: "%", value: (c: { lines: number }) => c.lines },
  nextReview: { at: "2026-12-01T00:00:00.000Z" },
});
const checkout = goal({ id: "checkout", statement: "The checkout service ships.", owner: "op:ana", workspace: "main", governedBy: ["coverage"], nextReview: { at: "2026-12-01T00:00:00.000Z" } });

const engine = new Engine({ goals: [coverage, checkout], store: new GitStore("/srv/checkout.git"), signer: engineSigner, trust: keyRing });
const preview = await engine.check({ requestId, goal: "checkout", base, change, actor, onBehalfOf: "op:ana", why, inputs });
preview.verdict; // pass | fail | unknown — unknown never passes
```

Requires Node 22.18 or later and the `git` binary. No runtime dependencies.

- [Design](docs/design.md): one noun, two edges, one verb, one record and one law, and what exists today.
- [Driving the engine from a harness](docs/harness.md): the three calls and what surrounds them.
- [Reconstruction loop](docs/reconstruction/protocol.md): rebuilding the package from its own goals and what that taught the goals.
- [Twenty-project test bed](docs/testbed/oss-20/README.md): Terra builds from Agrestic goals, independent Sol evaluation, and [executed results](docs/testbed/oss-20/results.md).
- [Build → check → repair harness](docs/testbed/feedback-loop.md): bounded independent checks and feedback-assisted repair, proved on the preserved regexparam failure.
- [Live Terra/Sol runs](docs/testbed/live-20/results.md): all 20 fixed-goal projects, preserved attempts, repair outcomes and regressions.
- [Deeper five-project cohort](docs/testbed/deep-5/results.md): fixed goals, visible-feedback repairs, held-out evaluation, and scope-grounded live reviews.
- [Redis, ripgrep and Excalidraw compatibility cohort](docs/testbed/large-3/results.md): pinned originals, upstream test evidence, live repairs, held-out results and remaining failures.
- [Agrestic's own goals](goals/index.ts): this package's goals in its own format. `npm run self` is the harness that keeps this repository's records, observes `main`, records judges' scores and keeps `agrestic.lock` current.

## Why

**Goal loops.** Building and designing products is a process, and processes run
on feedback loops: define a goal and its constraints, decide and act, collect
feedback, refine the decision-making and the trajectory. Goals nest. A goal
loop is always subordinate to one or more others, and the choice of a goal is
itself derived from another goal; follow that chain far enough and you reach a
divine, natural or stochastic origin. A parent loop manages its children's
goals and trajectories from its own feedback.

**Constraints over instructions.** As much as possible, define constraints and
decision-making systems rather than steps, so an agent can explore the space
while knowing its limits.

**Recoverable, not regenerable.** Goals plus records should let anyone rebuild
and re-justify the work. Software grows by prototyping and refining through
feedback, and people come to rely on behavior nobody wrote down, so the
rationale behind each change is kept, and compatibility tests are kept as
holds. Regenerating the artifacts from the goals alone is the test of whether
the goals say enough; it is not a promise that regenerated artifacts behave the
same.

**Compliance is monitored, not assumed.** Long-lived goals are checked against
their constraints and constitutions mechanically, with certificates that are
records, automated checks, and an audit trail that names who did what.

**Work is collaborative and attributed.** Some goals are never pursued alone.
Work is distributed across agents and operators, and every record names the
actor and the accountable person.

**Atomic steps.** Work on a goal lands whole or not at all, as a database
transaction does. Framers frame the whole house or none of it. A worker starts
only what it can finish, or rescopes the work until it can; unfinished private
work is kept for resumption, and nothing partial reaches the workspace.

**Policy as goals.** Compliance trees and principle trees are one graph of
goals. A goal inherits constraints by referencing another goal, such as a base
code style, and the engine resolves every layer: holds only tighten.
Principles are the qualitative mirror of compliance, qualities you want but
cannot measure; compliance is quantitative. Both are goals.

**Data over time.** Compliance and goal-seeking need measurements recorded over
time, so the trajectory and velocity of improvement are visible and bounds move
on evidence rather than opinion.

## Open questions

Goals defined in latent space, such as ordering candidates by distance from a
goal's description, need the data the later phases produce before they are
more than guesswork.
