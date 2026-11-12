# Agrestic philosophy

**Goal loops.** Building and designing products is a process, and processes run
on feedback loops: define a goal and its constraints, decide and act, collect
feedback, refine the decision-making and the trajectory. Goals nest. A goal
loop is always subordinate to one or more others, and the choice of a goal is
itself derived from another goal; follow that chain far enough and you reach a
divine, natural or stochastic origin. A parent loop manages its children's
goals and trajectories from its own feedback.

**Prerequisites.** Goals can require other goals to finish first. For example,
framing and plumbing both `serve` a house, while plumbing declares
`dependsOn: ["frame"]`. Until the loaded frame goal is `finished`, plumbing
cannot acquire a new claim or land work. The owner updates the framing goal
and the harness reloads the definitions; plumbing can then proceed if its
other gates permit it. See the [dependency workflow](harness.md#dependencies).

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

**Organizational context.**Goals can inherit scoped priority groups and protected
obligations from one context parent. Explicit grants let a child replace a
priority group without weakening mandatory policies. See the
[company/research example](../examples/inherited-context.ts) and
[harness guide](harness.md#inherited-organizational-context).

The [versioned open-source test beds](testbed/context-v1/README.md) apply inherited context to 23 compatibility slices, with scoped implementation priorities, explicit delegation, and protected acceptance obligations. Historical bundles remain pinned for existing runs.

## Open questions

Goals defined in latent space, such as ordering candidates by distance from a
goal's description, need the data the later phases produce before they are
more than guesswork.
