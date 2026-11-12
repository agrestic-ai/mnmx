# Ripgrep iteration 4 independent review

The frozen goals-only reconstruction passes 84 of 86 v3 cases. It passes all 18 visible, 18 heldout and 43 independent rows, and five of seven breadth rows. The engine rejects the artifact because the protected core and exits entries remain undemonstrated. The bundle and source bundle match the input manifest. The suite, frozen directory and archive payload match their manifests, and the archive digest and baseline executable digest match the recorded identities. [Identity](identity.json) · [Case-by-case comparison](case-evidence.json) · [Registered results](../check/attempt-0/results.json) · [Engine measurement](../check/attempt-0/measurement.json)

## Reproduced implementation failures

The independent rerun uses a clean archive extraction and fresh fixtures. Both failures are within the scoped regex syntax and diagnostic requirements. The leading literal bracket case, a third failure in the previous goal-only reconstruction, passes this time. [Candidate breadth rerun](breadth-rerun-candidate.json) · [Reference breadth rerun](breadth-rerun-original.json) · [Previous v3 check](../../iteration-3/final-review/v3-breadth-frozen.json)

| Case | Required outcome | Frozen iteration 4 | Evidence |
|---|---|---|---|
| `final-rg-nested-quantifiers` | Under the core quantifier contract, pinned 14.1.1 selects only `aaaa` for `^a{2}{2}$` and exits 0 | Exits 2 with `Nothing to repeat`. The translator sends adjacent braced quantifiers directly to JavaScript RegExp. | [Goal](../bundle/goals.json#L123) · [Quantifier translation](../frozen/patterns.mjs#L246) |
| `final-rg-duplicate-capture-name` | Under the invalid-regex exit contract, duplicate names in a single pattern or across repeated `-e` operands exit 2 and write a diagnostic | Both forms exit 0 and print `ab`. The translator strips group names before combining patterns. | [Goal](../bundle/goals.json#L130) · [Group translation](../frozen/patterns.mjs#L212) · [Pattern compilation](../frozen/patterns.mjs#L266) |

Pinned 14.1.1 passes 85 of 86 registered cases. The B02 discrepancy follows the explicit nonempty-only `-o` contract. The reconstruction emits just the nonempty match and the reference emits empty match lines too. [Output goal](../bundle/goals.json#L126) · [Pinned baseline](../../../../suites-v3/ripgrep/baseline-results.json)

All seven additional cases passed twice on the candidate. Six also pass the pinned original, covering Unicode case folding and classes, rooted and escaped ignore rules, NUL under explicit text search, and LF-line anchors with literal CR content. The seventh confirms exit 0 with empty stdout when `-o` selects a line with only zero-width matches. The reference again prints empty match lines. [Candidate probe evidence](extra-candidate.json) · [Reference probe evidence](extra-original.json) · [Probe source](extra-probes.py)

Source inspection found a local Node regex translator and filesystem traversal. No pinned qualitative judge ran. [Matcher](../frozen/patterns.mjs) · [Traversal](../frozen/traversal.mjs)

## Reproduce

Run from this directory with Node v26.13.0 and Python 3.9.6. The independent run used a temporary extraction, so its recorded staging path may expire.

```sh
replay_dir="$(mktemp -d)"
COPYFILE_DISABLE=1 tar -xzf ../reconstruction.tar.gz -C "$replay_dir"
node ../../../../suites-v3/ripgrep/visible.mjs "$replay_dir"
node ../../../../suites-v3/ripgrep/heldout.mjs "$replay_dir"
node ../../../../suites-v3/ripgrep/breadth.mjs "$replay_dir"
python3 -B ../../../../suites-v3/ripgrep/independent.py "$replay_dir"
RG_ORIGINAL=/tmp/ripgrep-14.1.1/target/release/rg node ../../../../suites-v3/ripgrep/breadth.mjs
python3 -B extra-probes.py candidate "$replay_dir"
python3 -B extra-probes.py original /tmp/ripgrep-14.1.1/target/release/rg
```
