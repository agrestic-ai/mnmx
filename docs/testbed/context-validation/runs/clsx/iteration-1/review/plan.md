# clsx independent review plan

Read the frozen bundle README, `clsx-core` in goals.json, and the evaluator's coverage map before opening the candidate.

The three registered suites cover ordered composition, falsy and nonfinite values, numeric keys, recursive arrays, literal whitespace, frozen sparse arrays and export identity.

Check empty-string object keys before and between nonempty terms, object-valued entries whose contents would differ if accidentally traversed, and ordinary inherited enumerable keys as a boundary observation if the wording does not decide ownership.

Run stable, historical independent, and breadth probes against the frozen candidate and a fresh digest-verified extraction of the pinned original. Run new goal-derived probes on both snapshots with the same expectations. Exercise the package's public entry point and inspect the candidate's implementation and package metadata after recording this plan. Reproduce failures independently and classify them against the explicit requirement and exclusions. Keep registered and supplemental case IDs distinct.
