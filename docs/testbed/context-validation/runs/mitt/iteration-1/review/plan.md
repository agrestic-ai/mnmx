# mitt independent review plan

Read the frozen bundle README, `mitt-core` in goals.json, and the evaluator's coverage map before opening the candidate.

The three registered suites cover ordered delivery, symbol and wildcard events, duplicate and bulk removal, reentrancy, supplied Maps, typed snapshots, and exceptions.

Check typed snapshots when external Map mutation changes a list in place, identity of distinct equal-description symbols, and recovery after an exception on a detached emit. Keep wildcard registration mutation timing outside scope.

Run stable, historical independent, and breadth probes against the frozen candidate and a fresh digest-verified extraction of the pinned original. Run new goal-derived probes on both snapshots with the same expectations. Exercise the package's public entry point and inspect the candidate's implementation and package metadata after recording this plan. Reproduce failures independently and classify them against the explicit requirement and exclusions. Keep registered and supplemental case IDs distinct.
