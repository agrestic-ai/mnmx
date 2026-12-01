# mnmx — Goal & Compliance Engine

Nov 1, 2026 · @H

This document is the engine design behind the ideas in the [README](../README.md): goal loops, constraint-driven problem solving, compliance certificates, atomic work, collaborative farming and data-driven measurement over time, reduced to one noun, four relationships, one verb, one record and one law.

## The whole idea

The fundamental unit is the goal. Principles, constraints, objectives, policy packages and projects are all goals, differing only in which fields they fill in. The engine needs nothing else except a record of what happened and one way to change things.

**mnmx is headless.** It keeps goals, evidence and history, and decides what may land. It does not run agents or choose what to work on: external harnesses do, through three calls, `read`, `check` and `submit`. One harness can tend many goals and many harnesses can share one; a goal's history outlives any agent session.

|  | Name | Definition |
| --- | --- | --- |
| Noun | **Goal** | A statement of what should be true, with an owner and optional measure, bound and target. |
| Edge | **serves** | Why a goal exists: the goal it is in service of. Feedback flows up. |
| Edge | **governs** | What a goal applies to: the goals whose work it constrains. Obligations flow down. |
| Edge | **dependsOn** | What must finish first: the explicit prerequisites for claiming and landing work. |
| Verb | **submit** | Land a change atomically if its prerequisites are finished and its governing holds pass, subject to explicit hold overrides. The only write; `check` previews it. |
| Noun | **Record** | A signed, append-only entry: who, what, why, and every result. |
| Law | **Holds only tighten** | A governed goal may tighten an inherited bound, never loosen it. Only the goal that imposed a bound can loosen it. |

What this replaces:

- A **principle** is a goal with no measure; a **constraint**, a goal whose measure must hold; an **objective**, a goal with a target; a **project**, a goal with a workspace.
- A **compliance tree** and a **principle tree** are the same graph of goals.
- A **policy package** is an ordinary goal, published as a git package, that governs other goals. Policy is an edge, not a shape.
- A **certificate** is a record; the **ledger** is the chain of records.

## What exists

The package implements `goal` files and resolution with a lockfile; attested inputs kept by hash; `read`, `check` and `submit` over a git store and an in-memory one, where a land, its records and the claims it completes are one atomic write; claims, checkpoints, observe and judgment records, every chain verified when read; series, noise bands, ratchet proposals and signals computed from records and rolled up the `serves` edges. A small `mnmx` command wrapper can load a project's harness configuration and call the same API. It does not schedule work, run agents, or listen on a network. This repository is its own first workspace: `scripts/self.ts` keeps mnmx's records in its git, observes `main` with a trusted runner, records judges' scores, and keeps `mnmx.lock` current. The build plan at the end describes the development sequence; its phases are goals in `goals/phases.ts`, each waiting on the one before.

## Goals

A goal has up to three facets, and one goal can carry all three. Whether a goal can block work must be obvious at a glance, so a goal's summary, and anything a harness shows, puts `hold` first and loudly.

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
  acceptance: {
    "changed-lines": "Coverage counts the lines a change adds or edits, not the whole file.",
    generated: "Generated code is excluded from both sides of the ratio.",
  },
  owner: "team:checkout",
  serves: ["tests.trustworthy"],
  hold: { min: 85 },          // gates
  target: 95,                  // tracked; where the ratchet heads
  measure: { version: 2, unit: "%", from: "artifact:coverage.changed", value: (c: { lines: number }) => c.lines },
});
```

The **statement** says what should be true in a sentence or two. **Acceptance** entries say what it means in particular, one condition each under a stable id, so a reviewer, a judge or an agent rebuilding the work can check them one at a time. On their own they guide. A goal that wants them kept true holds on the `demonstrated` measure: tests name the entries they demonstrate as `goal#entry` (`coverage#generated`), a trusted runner attests which ones passing tests name, and the measure counts the rest, so `hold: { max: 0 }` says every entry is shown. Tests may reference multiple entries, and several tests may collectively cover one entry. Unknown entry references are faults. Counting references provides traceability, not proof of coverage: whether the suite meaningfully exercises the requirements is a separate judged quality. Each test need not demonstrate every clause, and mutation testing is an optional technique rather than a universal gate. A goal adopting the convention can start at `hold: { max: 3 }, target: 0` and ratchet down. The facets are typed against each other: a hold must suit its measure (a threshold for a quantity, a choice of the type the check reads, `true` for an approval), a target needs a quantity, and a judge comes with its criteria, so a goal file that mixes them does not typecheck, and `goal` refuses it at runtime too. Goals that share an owner or a review date take them from `goal.with({ owner, nextReview })`, and a goal's own value wins.

A goal can own a **workspace**: a git repo where work lands; every workspace, code or not, is git. Every live goal has one accountable **owner** (a person, `op:`, or a team or role, `team:` or `role:`, that decides by a process of its own; an agent or a runner cannot own a goal) and a **lifecycle state**, separate from how well it is doing:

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

**Only mechanical measures gate.** A hold whose measure reads a model judgment is refused when the goal is defined, and again at resolution for a goal built any other way. A named person's approval *is* mechanical (an authorized person's record exists for this exact change), so a required security sign-off can gate. The goal names who may approve, and the engine checks the attestation's verified signer against that list, never a name in its payload; an approval signed by anyone else, a runner or another person, is unknown, since it says nothing either way about the approver's decision. Whether a goal can block is decidable from its file alone.

### Judges are reusable; criteria belong to goals

A judge is an independently defined agent with a stable id, pinned model and evaluation prompt. Goals import the same judge and provide their own rubric and scoring scale. A goal may also carry a mechanical measure.

```typescript
// judges/reviewer.ts
export default agent({
  id: "project-reviewer",
  model: "<pinned model id>",
  prompt: "./judges/reviewer.md",
});

// goals/errors-humane.ts
import reviewer from "../judges/reviewer.ts";
export default goal({
  id: "errors.humane",
  statement: "Errors help the user recover and never expose internals.",
  owner: "team:support",
  judge: reviewer,
  criteria: {
    prompt: "./criteria/errors-humane.md",
    scale: { 1: "Leaks internals", 3: "Accurate but unhelpful", 5: "Says what to do next" },
  },
  nextReview: { on: "release" },
});
```

The judge's identity is its own id and definition commit, supplied by the harness through `judgeIdentity(reviewer, revision)`. A harness or trusted runner executes it against the project at an exact subject head, using the selected goal's statement and criteria, and returns a score with evidence and remaining gaps in the rationale. mnmx validates the score against that goal's scale and records it on that goal's chain. Scores and agreement are scoped to the goal and subject, so sharing a judge does not mix evaluations. Whoever landed the subject may not score it. Judgments never gate or ratchet.

Judge definitions and goal criteria are versioned in git. The harness loads the definitions in force before a change and retains their revisions for reproducible evaluation. Changing a judge definition starts a new judge series; changing a goal's criteria changes what that goal asks the judge to evaluate. Each judgment record keeps what it was judged against, the goal's statement, acceptance entries and criteria as they stood, so a later edit to the goal never relabels an old score.

**Agreement is the judge's feedback.** Operators reviewing the same change record their own judgments: ordinary records, never edits to the judge's score. Agreement is tracked as an achieve-goal, `judge.agreement`, and low or falling agreement prompts a submit that refines the judge. If operators disagree with each other as much as with the judge, the goal's statement is unclear, and the refinement belongs to the goal.

## The goal graph

Goals form a graph with four kinds of edge. Keeping them separate lets one node type carry purpose, policy, ordering and organizational context. Each relationship is acyclic on its own; unknown references, self-links and longer cycles are refused. A cycle names its involved goals. Oppositely directed edges of different kinds are allowed.

```mermaid
flowchart BT
  subgraph legend[purpose and policy examples]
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
- **dependsOn** answers *what must finish first*. It points from a goal to its direct prerequisites. It carries neither obligations nor feedback.

Goals are distributed as packages whose source is a git repo, so semver, lockfiles and update bots work unchanged. A goal pulls in a base code style by depending on its package.

### Prerequisites

Plumbing can declare `dependsOn: ["frame"]`, while both goals declare
`serves: ["house"]`. Every explicit prerequisite must have loaded state
`finished`; `stopped` is not completion. The engine refuses new claims and
records a rejection for submissions whose prerequisites are unfinished.
Break-glass applies only to holds and cannot bypass a prerequisite. Naming
framing and plumbing in one submission does not finish framing.

Readiness is separate from lifecycle: an active goal can have unsatisfied
prerequisites, and a waiting goal is not automatically promoted when they
finish. `read` reports the goal's `dependencies` as `satisfied` and a list of
prerequisite goals and states, ordered by goal id. `check` reports the same
information per target and names unfinished prerequisites in its blocks.

The loaded definitions are the completion authority. An owner declares the
bounded aim finished in the goal files; the harness reloads them. Later calls
use the new states; operations already running or queued retain the snapshot
captured when called, including through retries. Reopening framing blocks new
plumbing claims and submissions, while existing claims can still checkpoint
or release. Completion is checked only on explicit prerequisites: if framing
still says finished, reopening its foundation prerequisite does not implicitly
invalidate framing. Reopen framing too when its work is no longer valid.

Readiness needs no history scan. It does not change measurement obligations,
certification locks, or the hold-only `loosenings` diff. Successful claims and
submission outcomes record the evaluated prerequisite states in optional
signed `dependencies` metadata, preserving the decision after later reloads.
Historical records without the field remain valid. The engine provides no
automatic scheduling or completion API; the
[harness workflow](harness.md#dependencies) shows the explicit steps.

### Resolution

For a goal with a workspace, the engine follows accepted `governs` edges, transitively and root first, to build its obligations. They come only from accepted edges: the submitter never chooses which apply, and an agent cannot escape one by editing a parent reference or a local file.

1. **Thresholds tighten.** Two bounds merge to the stricter only when they are the same measure (definition, version, unit and scope); otherwise both stand.
2. **Choices are fixed.** For checks, the governing goal's choice stands unless it marks the bound `open`.
3. **Conflicts fail loudly.** Incompatible choices, or bounds no value can satisfy, stop resolution until an owner settles it.
4. **Authority follows imposition.** An owner may change their own goal within what governs it. Loosening an inherited bound needs the owner of the goal that imposed it; `open` is that owner delegating in advance.

The result and its hash go in `mnmx.lock`. Adopting a policy is the governed goal's owner adding a `governs` edge to the goal files, and that is itself a submit, so nothing is adopted silently. An edge names a goal in the set in force; pinning it to an exact revision of a published policy package belongs with package fetching. The engine can say what a proposed goal set would loosen; fetching packages and opening adoption submits is a harness's job, and no such bot exists yet.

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
3. **Land** against the head the change will actually land on. Within one engine, submits to the same goals and workspace queue in order; across engines sharing a repository, the land is a compare-and-swap, and a loser re-measures against the new head a bounded number of times. Land and record are one step: one store write moves the head, appends every target's record and releases the claim it completes, or nothing moves.

A rejection is recorded too, so failed work is still feedback. A change spanning several goals is one submit, checked against the union of their holds. Every submit carries a request id: repeating it returns the recorded result, so a retried hook never lands twice.

**Landing is not success.** A land records when its expected outcome should be observable and sets the goal's next review. When that comes due, a harness checks the observation and records what it learned. A before-and-after change is evidence, not proof of cause.

**No self-grading.** A change is measured with the goals, measures, bounds and judges in force *before* it. A submit that edits a goal file, a measure or a judge is checked against the old version, and the new one applies only to later changes. So no change can weaken its own check and benefit in the same landing. Tests are not part of the check: they are evidence a trusted runner gathers about the candidate, like a coverage report. A change that weakens a test is caught by the judge of whether tests demonstrate what they name, not by the gate, which is why that judge exists.

### Break-glass

In an emergency, a named person (never an agent) can land a change that fails a hold. It is a submit with `override: { holds, reason, expires }`, naming exactly which holds it bypasses, defaulting to 72 hours. It is recorded in red, notifies the owners of those holds, and creates an achieve-goal with a named owner to restore compliance. The failing result stays failed, with the override attached. Past expiry, the goal accepts only repair submits until it is resolved: a repair serves the repair goal, must pass every hold, and cannot break glass again. The repair goal is returned for the harness to adopt into the goal files; until then, the override record is what makes it a goal a submit may serve.

**Repairs are never blocked by the problem they fix.** Achieve-goals and health findings never gate. A service that already missed its availability target can land a repair under its holds; the shortfall stays visible until evidence changes it.

## Trusted inputs

Measures are only as honest as what they read, so every input is attested by something other than the submitting actor, using existing supply-chain standards.

- **Artifacts** (test results, coverage, licenses) are produced by a trusted runner, which signs a statement naming the input, the candidate it describes and its content's hash. The engine admits an input only when it is about exactly the candidate, its content matches its hash, its signature verifies against the trust ring, and its signer is neither the submitting actor nor the accountable person (approvals excepted: those are a person's own word). An agent cannot hand in its own coverage file. The statement is in-toto-shaped; adopting the in-toto and SLSA formats outright is a later phase.
- **Inputs are content-addressed and kept.** New records and measure results store the address of each signed attestation envelope, which includes the source, subject, payload and signature in its identity. Equal payloads can belong to distinct envelopes. Existing records keep their signed payload-hash references, which resolve through the original refs when the corresponding evidence is still available.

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
- **Tamper-evident.** Every record is signed by its actor and co-signed by the engine that appended it, each against a key the operator put in the trust ring, and the engine verifies every link and both signatures on every chain it reads: nothing in the store is believed until it passes. Once a chain is verified, a moved tip costs only its new records, verified as an extension of the old tip. The accountable person on a record must be in that ring too, so an agent cannot act on behalf of a name it made up. Keys are bound to an identity and an agent generates one per session, so it holds nothing long-lived; issuing and expiring keys, and a transparency log, are the harness's and a later phase's concern.
- **Audit** is a query over chains: who changed what, for which goal, under which obligations.
- **Recoverable, not regenerable.** Goals plus records let anyone rebuild and re-justify the work. Users rely on behavior nobody wrote down, so compatibility tests are kept as holds.

**Git is the only source of truth.** Each goal's records live on its own ref, `refs/records/<goal>`, as commits, so busy goals never contend with each other; a goal id is one ref component with no slash, so no goal's ref is another's directory; signed attestation envelopes live under `refs/inputs/attestation-v1-<digest>`. Every write is one `git update-ref` transaction with an expected old value on every ref it touches, so the workspace head, each target's record and the claims a land completes move together or not at all: there is never an unrecorded land or a half-landed change. Any database is only an index for queries across many goals (due reviews, friction, series), rebuilt from git. One submit lands in one repository; goals that change together belong in one repo, and nothing spans two.

## Measurement over time

Every record carries every quantity, so each goal accumulates a series per measure with no extra storage. Series are keyed by the measure's identity, its input, **version** and unit, and, for judgments, by **judge** identity, revision included: a series never reads another measure's results, and two revisions of one judge never pool. When a measure's version changes its series starts over; the old inputs are kept by hash, so a harness can replay the new version over them to bridge the history, but the engine does not do that yet.

```typescript
series(goal, measure, { version?, unit?, judge?, window? }): { at: Time; value: number; record: Hash }[]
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
- Rollup: which goals serving this one, directly or transitively, are stalled, drifting, overdue, failing on their latest record or carrying an open override.

The rollup is what makes a principle more than a sentence. A principle has no measure of its own, but every goal below it reports up, so the principle sees where the work done for it stands.

**Steering** is ordinary work on the goals themselves: tighten or open a hold, set or move a target, add or retire a goal, reassign an owner. Each is a submit with its own record.

**Evidence for loosening, checked mechanically.** The engine detects a loosening by diffing the resolved rules at base and head, as resolutions or as two versions of `mnmx.lock`. A loosening should cite records (for example, a hold that blocked 14 changes, 12 later overridden) and carry the owner's approval; a policy can hold on both, with an approval measure for the owner's sign-off. The owner decides whether the evidence persuades.

Collaboration falls out of the same pieces: many actors claim and submit to one goal, the merge queue orders them, and every record names who did what.

## Build plan

Start by observing, not owning: the first version runs inside existing CI and writes records, and each later phase has to be earned by what the records show. The `@mnmx/engine` package exports `goal`, `resolve`, `read`, `check`, `submit` and `series`, with what a harness needs to sign, trust, attest and store. Its `mnmx` command is an optional wrapper over a project-provided harness configuration; future GitHub checks and SDK or MCP adapters can use the same API. The wrapper does not change the engine's headless behavior. Each phase below is a goal in `goals/phases.ts` whose acceptance entries are its *done when*.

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
- **Forcing every hold to serve an aspire-goal:** it invites filler goals, so a harness may warn instead.

## Organizational context

A fourth relationship, `context.parent`, carries scoped priorities, explicit
delegation and protected obligations. A goal has one context parent and may
still serve many purposes. See the [harness contract](harness.md#inherited-organizational-context)
and [company/research example](../examples/inherited-context.ts). Priorities guide
work; protected mechanical obligations gate it. Context resolution does not infer
financial aggregation or grant permission to rewrite trusted definitions.

Policy-change review compares complete resolved obligations. Removing either
endpoint of a numeric range is a loosening, even if the remaining endpoint is
tightened. Opening numeric delegation also counts as a loosening. This differs
from a child's partial bound declaration, where omitted endpoints continue to
inherit their parent's restrictions. Protected obligations remain closed to
delegation and break-glass overrides.

## Project trees

Choose a project boundary when a team can name its own outcome, evidence and stopping condition. Keep direction at the level that owns it. Descendants see changes through their parent links.

| Project | What the team owns | Evidence at that level |
| --- | --- | --- |
| Company | Make a product customers can rely on | Retention and the reasons customers renew |
| Sales | Help qualified customers make an informed buying decision | Prospects can accurately describe the capabilities demonstrated |
| Engineering | Keep the advertised workflow dependable | Release checks and observed failures on the supported workflow |
| AntFarm | Make a neighborhood and its colonies feel like one living world | A player can follow a worker from a street-level event back to its nest |
| AntFarm → Marketing | Show prospective players what makes this world interesting | Each campaign claim can be traced to captured gameplay |
| AntFarm → Marketing → Trailer | Deliver a roughly five-minute film | A viewer can explain the street-to-colony connection after watching the cut |

Sales and Engineering can work concurrently under a shared company commitment. Marketing can commission a trailer and a store-page image under the same campaign. A parent edit reaches both teams on their next read. Each piece keeps its own acceptance evidence, and finishing one leaves the other available. A parent can inspect descendants and their lifecycle states while keeping its own goals and queue.

The project hierarchy organizes workspaces. The goal graph still describes purpose, policy, prerequisites, and delegated priorities within them. The CLI guide covers creating and finishing an initialized subproject. The harness guide shows how to compose an existing catalog in memory. [Subproject workflow](cli.md#give-a-subproject-its-own-outcome) · [Catalog composition](harness.md#compose-an-existing-catalog-for-a-deliverable)
