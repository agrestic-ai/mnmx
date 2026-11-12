# ripgrep validation breadth

Fresh pinned-original baseline: 39/40 case rows pass. Each case may contain several assertions.

| Functional requirement | Executed cases |
|---|---|
| core | V01, V02, H01, H02 |
| filters | V03, V04, V05, H03, H04, H05, B01 |
| patterns | V06, V07, H06, H07, B04 |
| output | V08, V09, V10, V11, H08, H09, H10, H11, B02 |
| context | V12, H12 |
| walk | V13, V14, H13, H14, B03 |
| streams | V15, V16, H15, H16 |
| exits | V17, V18, H17, H18 |

Additional breadth cases exercise Unicode word boundaries, regex empty matches, explicit ignored/hidden files and repeated literal patterns. B02 reproduces a disagreement: the goal says `-o nonempty matching substrings`, but pinned 14.1.1 emits blank lines for empty regex matches. Retain the case and original failure as a documented reference/contract divergence; do not silently change either to make the baseline green. Existing scoped cases cover CLI combinations, recursive traversal, ignore/glob filters, stdin, NUL handling and failures. PCRE2, replacement, encodings beyond UTF-8, mmap, concurrency and platform races remain outside the stated slice.

## Version 2 interactions

43 independent regression cases cover all scoped requirement categories. Fourteen previously ambiguous behaviors now have explicit pinned-reference semantics in the version-2 goals. All 43 pass the pinned original. B02 in the earlier breadth split remains the nonempty-only contract divergence. R25 now requests --sort path to avoid nondeterministic unsorted mixed stdin/file output; the first failing baseline remains recorded separately.

## Version 3 regular expressions

Version 3 retains the 83 v2 cases and adds three breadth rows. `final-rg-class-bracket` checks a literal leading closing bracket in positive and negated classes. `final-rg-nested-quantifiers` checks consecutive braced repetitions. Both derive from `ripgrep-cli#core`. `final-rg-duplicate-capture-name` checks that repeated capture names within one pattern or across repeated -e patterns produce exit 2 and nonempty stderr under `ripgrep-cli#exits`. The pinned 14.1.1 baseline passes all three new rows and 85/86 overall. B02 retains the existing explicit contract divergence.

```sh
RG_ORIGINAL=/tmp/ripgrep-14.1.1/target/release/rg node breadth.mjs
node breadth.mjs ../../runs/ripgrep/iteration-3/frozen
```
