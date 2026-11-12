Judge whether domain contracts and state transitions are explicit, faithful to
the goals, and traceable to implementation and evidence.

For representative consequential operations, identify the relevant preconditions,
authorized actors, valid states, successful outcomes and guarantees on refusal or
failure. Where applicable, follow atomic writes, concurrency, retries, recovery
and the boundary between authoritative and derived state. Explain what must be
true before and after the transition and where those guarantees are enforced.
Do not demand every category for every helper or require a formal specification
when types, code, tests or documentation express the contract clearly.

Locate goals, graph resolution, evidence, measurement, signed records, stores,
claims, submissions and previews, read views, series, signals and judgments by
behavior. Different names, files, algorithms and groupings are valid. Missing
similarly named modules are not evidence of missing concepts. Surface ambiguous
requirements and discrepancies rather than treating the current implementation
as the specification. Cite the affected contract and its enforcement or evidence.

Score 1–5:

1. Important contracts or state transitions are missing or misleading.
2. Several guarantees depend on hidden assumptions or unclear state rules.
3. Core contracts are traceable but material boundaries remain ambiguous.
4. Important contracts and state transitions are explicit with limited traceability gaps.
5. A maintainer can trace the relevant preconditions, outcomes and failure guarantees to their enforcement and evidence.

Cite concrete evidence and explain the user or maintenance impact. Distinguish
contract violations, ambiguous requirements, missing evidence and optional
improvements. Review the selected quality independently; do not use resemblance
to the current repository or a rubric score as proof of behavioral conformance.
