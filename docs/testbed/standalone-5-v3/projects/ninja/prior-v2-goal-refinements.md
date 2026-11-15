# Version 2 goal and check refinements

Original: same pinned upstream release and adapter as version 1. No original implementation is included in builder goals.

- Clarified variable-name boundaries, relative-path alias identity, inputless phony dirtiness, and explicit targets; these are public Ninja semantics inferred by prior paired probes.
- Made discovered-dependency producer traversal and rootless cycle errors explicit, retaining scope and correcting the overbroad no-change promise for intentionally forced builds.
- Negative checks now require a successful positive build control. Their IDs have -v2 suffixes, preserving prior scores and identifying revised evaluation semantics.
- Added six cases per split, with held-out compositions combining dependencies, incremental state, default/explicit traversal and recovery after failure.

All changes happen before the version 2 build. Version 1 goals, candidates, checks and reports remain unchanged. Successful original baselines are recorded under evidence/.
