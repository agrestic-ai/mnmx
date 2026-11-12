# Ripgrep iteration 3 final review

The frozen candidate passes all 83 v2 rows. This includes the pinned Unicode and traversal interactions from iteration 1 and the escaped leading ignore characters and descendant repository markers clarified after iteration 2. The pinned 14.1.1 baseline passes 82/83 because B02 requires nonempty-only `-o` output and the original emits empty match lines. The frozen payload and bundle match their manifests. [V2 coverage](../../../../suites-v2/ripgrep/coverage.md) · [Frozen results](../check/attempt-0/results.json) · [Identity](identity.json)

## Reproduced scope violations

| Case | Protected entry | Pinned 14.1.1 | Frozen iteration 3 |
| --- | --- | --- | --- |
| `final-rg-class-bracket` | [core](../bundle/goals.json#L123) | On lines `]`, `a`, `b`, `^[]a]$` prints the first two and `^[^]a]$` prints the third. Both exit 0. | Both exit 2 and report an empty character class operand. [Class parser](../frozen/matcher.mjs#L187) |
| `final-rg-nested-quantifiers` | [core](../bundle/goals.json#L123) | `^a{2}{2}$` selects only `aaaa` from runs of one to five a characters. | Exits 2 with a regex syntax diagnostic. [Quantifier translation](../frozen/matcher.mjs#L276) |
| `final-rg-duplicate-capture-name` | [exits](../bundle/goals.json#L130) | `^(?<dup>a)(?<dup>b)$` exits 2 with a duplicate capture group diagnostic. | Exits 0 and prints `ab`. [Capture translation](../frozen/matcher.mjs#L242) |

These cases use the pinned engine's supported character class, repetition and capture syntax and exercise the goals' class, quantifier and invalid-regex requirements. The duplicate capture gate also checks reused names across separate `-e` operands. The v3 baseline passes all three new rows, for 85/86 overall. The frozen candidate fails the three new rows. [V3 coverage](../../../../suites-v3/ripgrep/coverage.md) · [V3 pinned results](../../../../suites-v3/ripgrep/baseline-results.json) · [Frozen v3 breadth results](v3-breadth-frozen.json)

## Additional observations

- `-H hit - -` with piped `hit\nmiss\n` prints the selected line twice on the candidate and once on the original. Both exit 0 with empty stderr. The stream goal specifies that `-` searches stdin but does not specify repeated references to the same stream. The difference remains ambiguous. [Streams goal](../bundle/goals.json#L129)
- The other supplemental scenarios agree on exit code, output bytes and presence of diagnostics. They exercise a leading hyphen in a character class, Unicode word boundaries with repeated patterns, adjacent context groups, ignored and hidden paths with glob overrides, and sorted traversal when one directory name prefixes a file name. [Observations](observations.json)

The v2 and v3 cases cover all eight entries. The candidate implements traversal and matching locally using Node and its regular expression engine. The scope excludes PCRE2, multiline search, non-UTF-8 encodings, and performance parity. The executed tests sample the named features and combinations. No pinned qualitative judge ran.

## Reproduce

From this directory, with Node v26.13.0, Python 3.9.6 and the pinned executable from baseline provenance:

```sh
python3 probes.py ../frozen /tmp/ripgrep-14.1.1/target/release/rg
node ../../../../suites-v3/ripgrep/breadth.mjs ../frozen
RG_ORIGINAL=/tmp/ripgrep-14.1.1/target/release/rg node ../../../../suites-v3/ripgrep/breadth.mjs
```
