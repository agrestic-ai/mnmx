# flattie independent review plan

Read the frozen bundle README, `flattie-core` in goals.json, and the evaluator's coverage map before opening the candidate.

The three registered suites cover path glue, nullish treatment, holes, empty branches and prefix rules, frozen inputs, and function identity.

Check ordinary literal own keys including empty strings and prototype-like names, sparse length-only branches in both modes, deep mixed paths, and preservation of negative zero.

Run stable, historical independent, and breadth probes against the frozen candidate and a fresh digest-verified extraction of the pinned original. Run new goal-derived probes on both snapshots with the same expectations. Exercise the package's public entry point and inspect the candidate's implementation and package metadata after recording this plan. Reproduce failures independently and classify them against the explicit requirement and exclusions. Keep registered and supplemental case IDs distinct.
