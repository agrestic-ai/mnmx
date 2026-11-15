# Version 2 goal and check refinements

Original: same pinned upstream release and adapter as version 1. No original implementation is included in builder goals.

- Clarified reference-derived semantics instead of treating new differences as unstated requirements: Unicode ordering, boolean short circuiting, binary stream traversal order, unary minus, comparison associativity, and dot-token adjacency.
- Preserved the existing public syntax/composition scope, making keyword property names and negative filter arguments explicit. These previously failed clear or reasonably inferred requirements.
- Calibrated error checks: a successful identity control is required before a negative test receives credit. Modified IDs carry a -v2 suffix; old run scores remain unchanged.
- Added six visible semantic probes and six held-out composed workflows. Held-out cases vary composition/state rather than only literal labels.

All changes happen before the version 2 build. Version 1 goals, candidates, checks and reports remain unchanged. Successful original baselines are recorded under evidence/.
