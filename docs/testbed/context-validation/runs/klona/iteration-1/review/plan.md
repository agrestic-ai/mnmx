# klona independent review plan

Read the frozen bundle README, `klona-core` in goals.json, and the evaluator's coverage map before opening the candidate.

The three registered suites cover supported containers, frozen mixed objects, invalid Dates, typed families and subviews, sparse indexed values, and safe own proto-like data.

Check prototype-like own data nested across containers, signed-zero and NaN typed-array content, custom enumerable string properties on arrays as a scope boundary, and mutating the clone in both directions.

Run stable, historical independent, and breadth probes against the frozen candidate and a fresh digest-verified extraction of the pinned original. Run new goal-derived probes on both snapshots with the same expectations. Exercise the package's public entry point and inspect the candidate's implementation and package metadata after recording this plan. Reproduce failures independently and classify them against the explicit requirement and exclusions. Keep registered and supplemental case IDs distinct.
