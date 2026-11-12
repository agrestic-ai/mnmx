# Pinned-original compatibility cohort results

Fresh live Terra builds; at most two visible-feedback repairs; independent scope-grounded Sol reviews. Goals and all cases fixed before building. Held-out cases ran after every live repair ended and never entered repair feedback.

| Project | Attempts | Visible first → final | Held-out first → final | Final Sol | Visible repair | Regressions visible / heldout |
| --- | --- | --- | --- | --- | --- | --- |
| redis | 3 | 19/19 → 19/19 | 18/18 → 18/18 | fail | false | 0 / 0 |
| ripgrep | 3 | 18/18 → 18/18 | 18/18 → 18/18 | fail | false | 0 / 0 |
| excalidraw | 3 | 10/12 → 11/12 | 10/12 → 12/12 | pass | false | 0 / 0 |

These are bounded compatibility slices tested against pinned originals, not full upstream recreations. Finite checks do not establish completeness. Initial builds receive goals only; repairs are coached with visible failures and scoped review evidence. Heldout recovery measures generalization, not a repair trained on heldout failures. Filesystem isolation is instructional. Model identity is backed by coordinator tool dispatch records, not response JSON alone. See summary.json for each case and transition, cohort.json for frozen input hashes, and dispatch-journal.json for live agent provenance.
