# Agrestic — Goal & Compliance Engine

Nov 1, 2026 · @H

This document is the engine design behind the ideas in the [README](../README.md): goal loops, constraint-driven problem solving, compliance certificates, atomic work, collaborative farming and data-driven measurement over time, reduced to one noun, two edges, one verb, one record and one law.

## The whole idea

The fundamental unit is the goal. Principles, constraints, objectives, policy packages and projects are all goals, differing only in which fields they fill in. The engine needs nothing else except a record of what happened and one way to change things.

**Agrestic is headless.** It keeps goals, evidence and history, and decides what may land. It does not run agents or choose what to work on: external harnesses do, through three calls, `read`, `check` and `submit`. One harness can tend many goals and many harnesses can share one; a goal's history outlives any agent session.

|  | Name | Definition |
| --- | --- | --- |
| Noun | **Goal** | A statement of what should be true, with an owner and optional measure, bound and target. |
| Edge | **serves** | Why a goal exists: the goal it is in service of. Feedback flows up. |
| Edge | **governs** | What a goal applies to: the goals whose work it constrains. Obligations flow down. |
| Verb | **submit** | Land a change atomically if every hold that governs it passes. The only write; `check` previews it. |
| Noun | **Record** | A signed, append-only entry: who, what, why, and every result. |
| Law | **Holds only tighten** | A governed goal may tighten an inherited bound, never loosen it. Only the goal that imposed a bound can loosen it. |

What this replaces:

- A **principle** is a goal with no measure; a **constraint**, a goal whose measure must hold; an **objective**, a goal with a target; a **project**, a goal with a workspace.
- A **compliance tree** and a **principle tree** are the same graph of goals.
- A **policy package** is an ordinary goal, published as a git package, that governs other goals. Policy is an edge, not a shape.
- A **certificate** is a record; the **ledger** is the chain of records.

## Goals

A goal has up to three facets, and one goal can carry all three. Whether a goal can block work must be obvious at a glance, so the CLI and file format always show `hold` first and loudly.

| Facet | Field | Effect | Was called |
| --- | --- | --- | --- |
| **Aspire** | `judge` | Judged; guides review and ranking | Principle |
| **Achieve** | `target` | Tracked over time | Objective |
| **Hold** | `hold` | Gates every submit it governs | Constraint, rule |

A reliability goal can hold 99.5% availability, aim at 99.9% and be judged on customer trust, all in one file, so there is no separate principle, policy and project to keep in sync.

```typescript
// goals/coverage.ts
export default goal({
  id: "coverage",
  statement: "Changed code is covered by tests.",
  owner: "team:checkout",
  serves: ["tests.trustworthy"],
  hold: { min: 85 },          // gates
  target: 95,                  // tracked; where the ratchet heads
  measure: { version: 2, unit: "%", from: "artifact:coverage.changed", value: (c) => c.lines },
});
```

A goal can own a **workspace**: a git repo where work lands; every workspace, code or not, is git. Every live goal has one accountable **owner** (a person, or a role with a named decision process) and a **lifecycle state**, separate from how well it is doing:

| State | Meaning |
| --- | --- |
| Active | There is justified work for a harness to consider, not necessarily an agent running. |
| Waiting | The next useful step depends on a date, an event or new evidence. |
| Blocked | An approval, capability or dependency is missing; the record says what would unblock it. |
| Finished | The owner judged the bounded aim achieved. |
| Stopped | The owner retired the goal or judged more effort unjustified. |

Every active, waiting or blocked goal has a **next review** (a time, an event or new evidence). Due and overdue reviews are queryable, so a standing goal needs no constantly running agent, and waiting is an ordinary decision.

Measures come in two kinds, and the engine treats them differently:

- **Quantities** return a number. Bounds are thresholds (`min`, `max`), and they get time series.
- **Checks** return pass/fail with a reason (license allowlist, banned API, approved logger). Bounds are a fixed choice. No series, because a boolean has no trajectory worth plotting; the count of failing changes is tracked instead.

Measures are pure: same inputs, same result. Expensive or non-deterministic work (a test run) happens beforehand as an attested input. Every verdict is **pass, fail or unknown**: missing evidence or a crashed measure is unknown, and unknown never passes.

**Only mechanical measures gate.** A hold whose measure reads a model judgment is refused at resolution. A named person's approval *is* mechanical (an authorized person's record exists for this exact change), so a required security sign-off can gate. Whether a goal can block is decidable from its file alone.

### Judges live in goals

An aspire-goal has no numeric measure, so it carries its own judge: an agent defined in the goal file.

```typescript
// goals/errors-humane.ts
export default goal({
  id: "errors.humane",
  statement: "Errors help the user recover and never expose internals.",
  owner: "team:support",
  judge: agent({
    model: "<pinned model id>",
    prompt: "./judges/errors-humane.md",
    scale: { 1: "Leaks internals", 3: "Accurate but unhelpful", 5: "Says what to do next" },
  }),
});
```

The judge is versioned in git with its goal. Its identity is the goal's id and commit, so changing its model, prompt or scale is a submit that starts a new series. A harness or the trusted runner executes the judge, never the actor being scored; Agrestic stores and checks its output.

**Agreement is the judge's feedback.** Operators reviewing the same change record their own judgments: ordinary records, never edits to the judge's score. Agreement is tracked as an achieve-goal, `judge.agreement`, and low or falling agreement prompts a submit that refines the judge. If operators disagree with each other as much as with the judge, the goal's statement is unclear, and the refinement belongs to the goal.

## The goal graph

Goals form a graph with two kinds of edge. Keeping them separate is what lets one node type carry both purpose and policy.

```mermaid
flowchart BT
  subgraph legend[one node type, two edge types]
    direction BT
    trust["tests.trustworthy<br/><i>aspire</i>"]
    coverage["coverage<br/><b>hold</b> min 85 · target 95"]
    checkout["checkout-service<br/><i>workspace</i>"]
    tsstyle["ts-style<br/><b>hold</b> (policy package)"]
    base["base<br/><b>hold</b> (policy package)"]
  end
  coverage -- serves --> trust
  checkout -- serves --> coverage
  base -. governs .-> tsstyle
  tsstyle -. governs .-> checkout
  coverage -. governs .-> checkout
```

Solid edges are `serves` (feedback flows up); dotted edges are `governs` (obligations flow down).

- **serves** answers *why*. It points up to the goal this one exists for. A hold-goal serves an aspire-goal; a project serves an objective. Feedback and rollups travel along it.
- **governs** answers *where*. It points down to the goals whose work this one constrains. Inheritance travels along it.

Goals are distributed as packages whose source is a git repo, so semver, lockfiles and update bots work unchanged. A goal pulls in a base code style by depending on its package.

### Resolution

For a goal with a workspace, the engine follows accepted `governs` edges, transitively and root first, to build its obligations. They come only from accepted edges: the submitter never chooses which apply, and an agent cannot escape one by editing a parent reference or a local file.

1. **Thresholds tighten.** Two bounds merge to the stricter only when they are the same measure (definition, version, unit and scope); otherwise both stand.
2. **Choices are fixed.** For checks, the governing goal's choice stands unless it marks the bound `open`.
3. **Conflicts fail loudly.** Incompatible choices, or bounds no value can satisfy, stop resolution until an owner settles it.
4. **Authority follows imposition.** An owner may change their own goal within what governs it. Loosening an inherited bound needs the owner of the goal that imposed it; `open` is that owner delegating in advance.

The result and its hash go in `agrestic.lock`. Adopting a policy is the governed goal's owner adding a `governs` edge to an exact revision. When the policy publishes a new version, the update bot opens an adoption submit showing which recorded changes would now get a different verdict; nothing upgrades silently.

## Doing work

Work is planned as a claim, carried out privately, and landed as a submit. Nothing partial ever reaches a workspace, and unfinished work is never thrown away either.

### Claim

Before starting, an actor submits a claim: the goal it serves, its scope, an estimate, and the observation it expects to change. Start only what you can finish, like framing a whole house. A claim is a git ref, `refs/claims/<goal>/<scope>`: creating a ref that already exists fails, so the first claimant holds the lock, and an expired claim is released by deleting its ref with a check that it hasn't changed. Work happens on a private branch with recorded checkpoints, so another run or harness can resume the claim without the first conversation. A claim that expires unfinished is reviewed and rescoped smaller; its checkpoints and findings are kept, and nothing from it lands. A claim may aim to learn: a disproven hypothesis is a useful result. Estimates against outcomes teach the system to size work.

### Submit

```typescript
submit({ requestId, goal, base, change, actor, serves, inputs }): Record | Rejection
```

```mermaid
flowchart LR
  req["submit(requestId, goal, base, change, actor, serves, inputs)"]
  dup{{"requestId<br/>seen before?"}}
  resolve["1. Resolve<br/>hold-goals governing the target<br/>(cached by lock hash)"]
  measure["2. Measure<br/>base + change against each hold<br/>using only attested inputs"]
  queue["3. Land<br/>merge queue, in order,<br/>against the real head"]
  land["Record: land<br/>head · lock · results · signature"]
  reject["Record: reject<br/>results · signature"]
  req --> dup
  dup -- yes --> same["return the recorded result"]
  dup -- no --> resolve --> measure
  measure -- every hold passes --> queue --> land
  measure -- any fail or unknown --> reject
```

Submit is the only write path.

1. **Resolve** the hold-goals governing the target (cached by lock hash).
2. **Measure** the candidate state (base + change) against each, using only attested inputs.
3. **Land** through a merge queue: changes are evaluated in order against the head they will actually land on, so busy goals never livelock on retries. Land and record are one step.

A rejection is recorded too, so failed work is still feedback. A change spanning several goals is one submit, checked against the union of their holds. Every submit carries a request id: repeating it returns the recorded result, so a retried hook never lands twice.

**Landing is not success.** A land records when its expected outcome should be observable and sets the goal's next review. When that comes due, a harness checks the observation and records what it learned. A before-and-after change is evidence, not proof of cause.

**No self-grading.** A change is measured with the goals, bounds and judges in force *before* it. A submit that edits a test, a measure or a judge is checked against the old version, and the new one applies only to later changes. So no change can weaken its own check and benefit in the same landing.

### Break-glass

In an emergency, a named person (never an agent) can land a change that fails a hold. It is a submit with `override: { holds, reason, expires }`, naming exactly which holds it bypasses, defaulting to 72 hours. It is recorded in red, notifies the owners of those holds, and creates an achieve-goal with a named owner to restore compliance. The failing result stays failed, with the override attached. Past expiry, the goal accepts only repair submits until it is resolved.

**Repairs are never blocked by the problem they fix.** Achieve-goals and health findings never gate. A service that already missed its availability target can land a repair under its holds; the shortfall stays visible until evidence changes it.

## Trusted inputs

Measures are only as honest as what they read, so every input is attested by something other than the submitting actor, using existing supply-chain standards.

- **Artifacts** (test results, coverage, bundle size, SBOMs) are produced by a trusted runner and signed as [in-toto](https://in-toto.io) attestations; build provenance follows [SLSA](https://slsa.dev). An agent cannot hand in its own coverage file.
- **Inputs are content-addressed.** The record stores each input's hash, so any verdict can be re-run later and must give the same answer.

## Records

One record type serves as certificate, audit log, rationale store and time series.

```typescript
type Record = {
  prev: Hash;              // previous record for this goal: the chain is the ledger
  kind: "claim" | "checkpoint" | "land" | "reject" | "override" | "observe" | "judgment";
  requestId: string;       // a retry returns the same record
  goal: string;
  head?: Hash;             // workspace state after a land
  lock: Hash;              // resolved obligations it was checked against
  actor: string;           // "op:ana" or "agent:builder@model/prompt-hash"
  onBehalfOf: string;      // the accountable person; required for every agent
  serves: string[];        // the goals this is for: rationale as links
  why: string;             // the reason; for consequential changes, the tradeoff
  inputs: Hash[];          // attested inputs read
  results: Result[];       // every measure: { goal, version, pass | fail | unknown, value?, bound }
  signature: string;
};
```

- **Certified** means the goal's head has a land record whose `lock` matches today's resolution. Tightening a governing bound makes the head visibly *stale*; re-checking the unchanged head (an `observe` record) can clear it without inventing a change.
- **Tamper-evident.** Signing uses short-lived, identity-bound keys (Sigstore-style), so agents hold no long-lived secrets. The engine co-signs every land; chain checkpoints go to a transparency log once someone outside the repo needs to verify them.
- **Audit** is a query over chains: who changed what, for which goal, under which obligations.
- **Recoverable, not regenerable.** Goals plus records let anyone rebuild and re-justify the work. Users rely on behavior nobody wrote down, so compatibility tests are kept as holds.

**Git is the only source of truth.** Each goal's records live on its own ref, `refs/records/<goal>`, as signed commits, so busy goals never contend with each other. Landing is a compare-and-swap ref update, and `git push --atomic` covers several refs in one repo. Any database is only an index for queries across many goals (due reviews, friction, series), rebuilt from git. A change spanning several repos claims every affected goal first, checks them all, then pushes each; a failure partway leaves claims to release, never half-landed work. Goals that usually change together belong in one repo.

## Measurement over time

Every record carries every quantity, so each goal accumulates a series per measure with no extra storage. Series are keyed by measure **version** and, for judgments, by **judge**. When a measure's version changes, the engine replays the new version over the old attested inputs to produce a labelled *bridge* series, so history stays comparable instead of breaking.

```typescript
series(goal, measure, { version?, judge?, window? }): { at: Time; value: number; record: Hash }[]
```

| View | Definition | Tells you |
| --- | --- | --- |
| Trajectory | Values on the goal's landed heads, in time order, smoothed over a window | Where it has been |
| Velocity | Change per week in the smoothed value, signed so improvement is positive | How fast it is improving |
| Gap | Distance from the current smoothed value to an achieve-goal's target | How far is left |

Rejected submits are excluded from trajectories but counted as their own signal (effort per landed change). Checks get a failure count per period, not a trajectory.

### Noise

Every quantity has a measured noise band: the spread of its value when re-measured on an unchanged state (for example, re-running a flaky benchmark). The band is recorded with the measure and recalculated when its version changes.

- **Trends are robust.** Velocity is the slope of a robust fit over the window, reported with its confidence interval. A slope whose interval includes zero is shown as *flat*, not as improving or regressing.
- **Forecasts are ranges or nothing.** When the interval excludes zero, the gap can be shown as a range of dates. Otherwise there is no forecast. A single-date ETA is never shown.
- **Nothing reacts inside the band.** Changes smaller than the noise band don't trigger alerts, ratchet proposals or drift flags.

### The ratchet proposes, a person accepts

When a goal holds a bound and aims at a target on the same measure, the engine can ratchet: if the smoothed value has stayed stricter than the hold's bound by more than the noise band for the whole window, it opens a submit moving the bound toward the target, to the smoothed value minus the band. A person accepts or rejects it. A single lucky run never moves a bound, and nothing tightens without someone owning the decision.

### Aspire-goals over time

Judgments are scores, so aspire-goals get trajectories too, per judge. They never gate and never ratchet. An aspire-goal trending down while every hold that serves it passes is the clearest sign that a hold measures the wrong thing: a completion rate can rise because hard cases left the denominator. Keep broader observations beside every optimized number.

## Feedback and steering

The goal loop needs no extra machinery: records are the feedback, `serves` edges carry it upward, and steering is a submit to the goals below.

**Signals** every goal exposes along its `serves` edges:

- Trajectory and velocity of each quantity, and the gap to each target.
- Stalled goals: a gap still open with velocity near zero.
- Drift: an aspire-goal falling while its holds pass.
- Friction: rejection rate, overrides and their age, how often each hold blocks work.
- Sizing: claim estimates against actual outcomes, and how many claims expire unfinished.
- Calibration: each judge agent's agreement with operators, and operators' agreement with each other.
- Follow-up: overdue reviews, and lands whose expected outcome was never checked.

**Steering** is ordinary work on the goals themselves: tighten or open a hold, set or move a target, add or retire a goal, reassign an owner. Each is a submit with its own record.

**Evidence for loosening, checked mechanically.** The engine detects a loosening by diffing the resolved rules at base and head. A loosening must cite records (for example, a hold that blocked 14 changes, 12 later overridden) and carry the owner's approval. The hold checks that both exist; the owner decides whether the evidence persuades.

Collaboration falls out of the same pieces: many actors claim and submit to one goal, the merge queue orders them, and every record names who did what.

## Build plan

Start by observing, not owning: the first version runs inside existing CI and writes records, and each later phase has to be earned by what the records show. One package, `@agrestic/engine`, exports `goal`, `resolve`, `read`, `check`, `submit` and `series`; a CLI, a GitHub check and a thin SDK or MCP adapter for harnesses wrap it.

1. **Observe.** `goal` files, `resolve` with lockfile, and `check` as a CI status writing signed records; holds report but don't block. One real chain: base → TypeScript style → one service. *Done when:* every pilot merge has a record, missing evidence reports unknown, and 100% of sampled verdicts replay identically.
2. **Gate.** Holds block through existing branch protection and its merge queue; break-glass with the repair-only freeze; the base package's holds on goals themselves. *Done when:* false blocks stay under 2% of pull requests for four weeks, with no unrecorded merges, and every block names the goal that imposed it.
3. **Connect a harness and own the write path.** `read` and `submit` for one real external harness; claims with checkpoints, request ids, attested inputs, next reviews and follow-ups. *Done when:* nothing lands outside `submit` for four weeks; a second run resumes an interrupted claim without the first conversation; retried hooks create no duplicates; rebuilding from records gives identical certification state; and a red-team agent fails to land a change that weakens its own check.
4. **Learn.** `series`, noise bands, bridges, ratchet proposals, sizing, friction and follow-up signals. *Done when:* every ratchet proposal clears its noise band, and at least one bound has changed on the evidence of a series.
5. **Judge.** Each aspire-goal's judge agent, with series, drift and calibration signals. *Done when:* every judge's agreement with operators has held above its target for four weeks.

### Left out on purpose

- **An internal agent runner or scheduler:** harnesses own attention and execution.
- **Protected effects beyond git** (deploys, spending, shared budgets): they need conditional authorization and idempotent adapters; add them when a pilot needs one.
- **Ranking and latent-space goals:** they need phase 4–5 data to be more than guesswork.
- **Single-date ETA forecasts**, and **automatic tightening**: bounds move only through accepted submits.
- **Forcing every hold to serve an aspire-goal:** it invites filler goals, so the CLI warns instead.
