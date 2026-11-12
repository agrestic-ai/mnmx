# dequal independent review plan

Read the frozen bundle README, `dequal-core` in goals.json, and the evaluator's coverage map before opening the candidate.

The three registered suites cover supported types, mutation, own constructor data, binary mismatches, and the absent Map key versus present undefined defect.

Check nested containers combining multiple supported types, same-buffer Uint8Array windows, and invalid Date timestamps as a contract boundary. Preserve the two documented original defects.

Run stable, historical independent, and breadth probes against the frozen candidate and a fresh digest-verified extraction of the pinned original. Run new goal-derived probes on both snapshots with the same expectations. Exercise the package's public entry point and inspect the candidate's implementation and package metadata after recording this plan. Reproduce failures independently and classify them against the explicit requirement and exclusions. Keep registered and supplemental case IDs distinct.
