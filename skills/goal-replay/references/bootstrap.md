# Bootstrap an existing repo

Establish the intended scope before deriving goals. Inspect repository guidance,
existing goals, package/build configuration, public entry points, documentation,
tests, and representative execution paths. Run the relevant baseline checks when
feasible. Record the source revision plus local changes; do not reset the tree.
Use a bounded source snapshot when later comparison needs a stable baseline.

Identify the core user journeys and externally observable contracts: input/output
formats, API/CLI names clients depend on, persisted data, integrations, supported
runtime, error behavior, and state transitions. Include relevant invariants such
as authorization, atomicity, retries, concurrency and expiry only where the
project actually has them. Do not import mnmx-specific features into other
repositories.

Separate three kinds of evidence:

- **Explicit intent:** user instructions, documented contracts, design rationale.
- **Observed behavior:** implementation and executable tests/probes.
- **Inference or conflict:** likely intent, undocumented choices, docs/code/test
  disagreement, and missing behavior.

For projects developed in Codex, Claude Code or Pi, `mnmx align --evidence`
from the project root previews user turns with file and line citations.
`mnmx align` reviews those turns against current goals using Codex.
Use the report to locate decisions and corrections in the evidence map.
Keep tentative suggestions labeled as such. On later reviews, `--since`
can focus the comparison on recent conversations.

Record the specific decision supported by a correction. Infer a broader owner
preference only with corroboration, and give its scope and counterevidence.
Repeated scheduled requests provide little evidence of a new decision.

Start from an independent reference or ordinary user journey. For each major
goal, describe a plausible implementation that passes its checks but misses
the outcome. Use a supported example to identify the smallest distinguishing
check. Name the denominator for coverage, compare meaningful subgroups for
population claims, and observe untreated starts over a relevant period for
emergent behavior. Inventory membership alone leaves rates unknown. Compare
the gap with existing goals and queue order before proposing an edit. An
existing criterion may only need attention or a new observation.

Do not resolve conflicts by automatically treating code or tests as truth. Capture
an unresolved material choice, or state a reasonable assumption and its impact.
A compatibility requirement can legitimately preserve surprising behavior, but
record that as a deliberate contract rather than silently copying a bug.

Use existing goal conventions. Otherwise put the builder specification in
`goals/` and evaluator-only material in `docs/goal-replay/` (layout in
replay.md's "Series setup"). Avoid overwriting existing files with those names;
reconcile their purpose first.

For each requirement capture, in the repo's format:

- Stable ID and concise statement of intended behavior.
- Applicable inputs, outputs and public contracts.
- Must-hold invariants and important failure/edge semantics.
- Observable acceptance conditions; qualitative criteria separately.
- Dependencies on other goals or required environment, where meaningful.

In the evaluator evidence map, associate goal IDs with source locations, tests or
probes, confidence, and unresolved conflicts. This map is not builder input.
Maintain a feature inventory so a clean architectural story cannot hide omitted
features. Prefer several coherent goals over a line-by-line code paraphrase.

Review the candidate bundle as a standalone specification. Resolve dangling
references, hidden engine imports and missing interface definitions: an existing
executable goal format may require a concise schema description so a fresh agent
can interpret it without the original engine. Record any such schema/reference as
part of the disclosed input bundle. Do not smuggle implementation through it.
Public sample inputs or compatibility fixtures may be included if they are
intentional requirements; use synthetic examples rather than private data.

Validate goal syntax and cross-references using available local tools.

Draft the acceptance suite from the goals as described in replay.md's "Series
setup", with stable case IDs, and run it against the original as the baseline.
A case the original fails is either a baseline defect or a sign the goal
overreaches; resolve which before calling the goal intended.

Bootstrap is complete when the scoped feature inventory maps to understandable
goals, every important behavior has an acceptance case, and known uncertainty
is recorded. It is not proof that the repo is reconstructable; that claim
requires replay.
