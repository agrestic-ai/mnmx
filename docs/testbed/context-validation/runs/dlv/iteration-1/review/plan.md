# dlv independent review plan

Read the frozen bundle README, `dlv-core` in goals.json, and the evaluator's coverage map before opening the candidate.

The three registered suites cover dotted and literal segments, defaults, nullish roots/intermediates, falsey terminals and empty paths, including the pinned empty-string lookup defect.

Check false/zero as intermediate values under ordinary JS lookup, sparse arrays with explicit undefined, array length, and undefined-path failure precedence over nullish roots.

Run stable, historical independent, and breadth probes against the frozen candidate and a fresh digest-verified extraction of the pinned original. Run new goal-derived probes on both snapshots with the same expectations. Exercise the package's public entry point and inspect the candidate's implementation and package metadata after recording this plan. Reproduce failures independently and classify them against the explicit requirement and exclusions. Keep registered and supplemental case IDs distinct.
