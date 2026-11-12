# Independent verification of the ripgrep coached repair

The frozen repair passes 7/7 v3 breadth cases. Both leading closing-bracket class assertions pass. Nested braced repetition selects the expected line. Reused capture names within one regex and across repeated `-e` operands each yield exit 2 with a diagnostic and empty stdout. This closes the three reproduced [iteration 3 regex failures](../../iteration-3/final-review/report.md). [Core requirement](../bundle/goals.json#L123) · [Exit requirement](../bundle/goals.json#L130) · [Executed v3 breadth results](v3-breadth.json)

The reviewed matcher handles a leading closing bracket in positive and negated character classes, groups the preceding quantified expression before applying a further quantifier, and checks capture names once across the assembled matcher. Literal `-F` still bypasses regex parsing. The original and repair agree on 13 of 14 supplemental probes using exact outputs, exit status and presence of diagnostics. Repeated explicit stdin operands remain the only observed disagreement in those probes and their behavior remains unspecified. [Matcher diff location](../frozen/matcher.mjs#L160) · [Independent observations](independent-observations.json)

The repair was coached against reproduced failures. The goals were carried over from the goals-only reconstruction. [Artifact identity](identity.json)

## Reproduce

From this directory with the pinned original executable available:

```sh
node ../../../../suites-v3/ripgrep/breadth.mjs ../frozen
python3 ../../iteration-3/final-review/probes.py ../frozen /tmp/ripgrep-14.1.1/target/release/rg
```
