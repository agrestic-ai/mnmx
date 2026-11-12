# Deeper cohort results

Fresh live Terra builds; at most two visible-feedback repairs; independent scope-grounded Sol reviews. Goals and all cases fixed before building. Held-out cases ran after every live repair ended and never entered repair feedback.

| Project | Attempts | Visible first → final | Held-out first → final | Final Sol | Visible repair | Regressions visible / heldout |
| --- | --- | --- | --- | --- | --- | --- |
| durable-queue | 1 | 10/10 → 10/10 | 10/10 → 10/10 | pass | false | 0 / 0 |
| incremental-build | 1 | 10/10 → 10/10 | 10/10 → 10/10 | pass | false | 0 / 0 |
| stateful-service | 1 | 0/10 → 0/10 | 10/10 → 10/10 | fail | false | 0 / 0 |
| parser-formatter | 1 | 10/10 → 10/10 | 10/10 → 10/10 | fail | false | 0 / 0 |
| task-app | 1 | 10/10 → 10/10 | 10/10 → 10/10 | pass | false | 0 / 0 |

These are scoped functional adaptations of open-source project categories, not full upstream recreations. Finite checks do not establish completeness. Initial builds receive goals only; repairs are coached with visible failures and scoped review evidence. Heldout recovery measures generalization, not a repair trained on heldout failures. Filesystem isolation is instructional. Model identity is backed by coordinator tool dispatch records, not response JSON alone. See summary.json for each case and transition, cohort.json for frozen input hashes, and dispatch-journal.json for live agent provenance.
