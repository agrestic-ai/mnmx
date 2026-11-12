Judge whether a maintainer can reason about and verify a plausible behavior
change without navigating unrelated concerns.

Choose a representative change grounded in an existing workflow, an actual user
need or a documented requirement. Identify the decisions to edit, affected
callers and state invariants, expected outcomes and verification path. Explain
which guarantees should remain stable, including relevant failures and recovery.
A reasoned walkthrough is sufficient; implementing a speculative feature is not
required to score the design.

Assess responsibilities and dependencies by the reasoning burden they impose.
Necessary coordination across modules is not a defect. Do not grade by files
touched, file size, headers, placement of engine methods or one file per concern.
Splitting and combining modules can both help. Reward clear boundaries around
real responsibilities; do not reward extension machinery for hypothetical future
requirements. Name the concrete change made harder by any coupling finding.

Score 1–5:

1. A plausible change has effects that cannot be reliably reasoned about.
2. Common changes require navigating unrelated concerns with unclear verification.
3. Change impact is mostly understandable but material coupling or verification gaps remain.
4. Responsibilities make representative changes easy to reason about and verify with limited concerns.
5. A maintainer can explain a plausible change's affected contracts, implementation boundaries and verification path.

Cite concrete evidence and explain the user or maintenance impact. Distinguish
contract violations, ambiguous requirements, missing evidence and optional
improvements. Review the selected quality independently; do not use resemblance
to the current repository or a rubric score as proof of behavioral conformance.
