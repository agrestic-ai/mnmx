# Ripgrep iteration 5 independent review

**Registered pass, with a supplemental compatibility failure.** The frozen reconstruction passes 86 of 86 registered v3 cases: 18 visible, 18 heldout, 7 breadth, and 43 independent. The engine demonstrates all eight protected acceptance entries and reports no blocks. The reconstruction meets both explicitly revised examples. Two supplemental cases reproduce the same gap in valid Unicode capture names. The bundle, suite, engine, archive payload, pinned reference binary, and measurement identities match. The independently tested tree came from the frozen archive and matched its file manifest after testing. [Identity](identity.json) · [Per-case comparison](case-evidence.json) · [Engine measurement](../check/attempt-0/measurement.json)

## Revised regex requirements

The candidate passes all seven breadth rows when rerun from a fresh extraction. The supplemental CLI probe repeats the revised examples and checks additional nested quantifiers, capture alternatives and literal-mode controls. Eleven of thirteen supplemental cases passed in both trials. The pinned 14.1.1 executable passed all thirteen twice. [Candidate breadth](breadth-rerun-candidate.json) · [Reference breadth](breadth-rerun-original.json) · [Candidate supplemental trials](regex-probes-candidate.json) · [Reference supplemental trials](regex-probes-original.json)

| Requirement | Observed |
|---|---|
| Nested quantifiers | `^a{2}{2}$` selected only `aaaa` and exited 0. Nested braced repetition after a lazy quantified group, after `+`, and after `?` also matched the reference. |
| Duplicate names in one regex | A repeated capture name in a sequence or in disjoint branches returned exit 2, a nonempty diagnostic, and empty stdout. |
| Duplicate names across repeated `-e` | Both identical and mixed `(?<name>...)` / `(?P<name>...)` spellings returned exit 2 with a diagnostic and empty stdout. Distinct names in the same configuration and capture-like patterns under `-F` searched successfully. |
| Literal leading closing bracket | The positive class selected `]` and `a`. The negated class selected `b`. |

## Supplemental compatibility failure

Pinned 14.1.1 accepts `^(?<alpha²>aa)$` and prints `aa`. It also accepts `-e '^(?<first>aa)$' -e '^(?<a𐩀>b)$'` and prints `aa` and `b`. The candidate exited 2 with `rg: invalid capture name` and empty stdout in both trials for each case. Its capture-name parser admits Unicode decimal digits after the first character, which excludes the two Unicode numbers used here. The core entry specifies Unicode-aware grouping, and the exits entry specifies invalid-regex behavior and capture-name uniqueness. The bundle leaves the valid capture-name character grammar implicit in its 14.1.1 target. The reference executions establish validity for these supplemental cases. [Core entry](../bundle/goals.json#L123) · [Exits entry](../bundle/goals.json#L130) · [Capture-name parser](../frozen/regex.mjs#L157) · [Probe source](regex-probes.py)

The pinned baseline passes 85 of 86 registered rows. Its remaining B02 failure comes from printing empty matches in addition to `aa` under `-o a*`. The explicit bundle contract asks for nonempty matches only, which the reconstruction follows. [B02 candidate](breadth-rerun-candidate.json) · [B02 reference](breadth-rerun-original.json)

Source review found a standalone Node CLI using local argument parsing, regex translation and filesystem traversal. A shared set records capture names across all patterns. The translator groups an already quantified atom before applying the next quantifier. The protocol used a fresh builder context and instruction-based isolation on a shared filesystem. [Entry point](../frozen/index.mjs) · [Quantifier translation](../frozen/regex.mjs#L242) · [Pattern compilation](../frozen/regex.mjs#L264) · [Replay protocol](../replay-protocol.json)

## Reproduce

Run from this review directory with Node and Python 3.

```sh
replay_dir="$(mktemp -d)"
COPYFILE_DISABLE=1 tar -xzf ../reconstruction.tar.gz -C "$replay_dir"
node ../../../../suites-v3/ripgrep/breadth.mjs "$replay_dir"
RG_ORIGINAL=/tmp/ripgrep-14.1.1/target/release/rg node ../../../../suites-v3/ripgrep/breadth.mjs
python3 -B regex-probes.py candidate "$replay_dir"
python3 -B regex-probes.py original /tmp/ripgrep-14.1.1/target/release/rg
```
