# obj-str independent review plan

Read the frozen bundle README, `obj-str-classes` in goals.json, and the evaluator's coverage map before opening the candidate.

The three registered suites cover truthiness, literal whitespace, integer-key boundaries, inherited enumeration, shadowing, and current input values on repeat calls.

Check empty-string own keys among retained terms, mixed prototype-depth ordering and falsey shadowing, plus null-prototype ordinary dictionaries and literal constructor/proto-like names.

Run stable, historical independent, and breadth probes against the frozen candidate and a fresh digest-verified extraction of the pinned original. Run new goal-derived probes on both snapshots with the same expectations. Exercise the package's public entry point and inspect the candidate's implementation and package metadata after recording this plan. Reproduce failures independently and classify them against the explicit requirement and exclusions. Keep registered and supplemental case IDs distinct.
