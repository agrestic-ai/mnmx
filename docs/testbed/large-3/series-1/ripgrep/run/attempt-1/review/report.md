# Review: fail

Read both requirement bundle files before candidate inspection and wrote plan.md before source inspection. All 18 visible mechanical results pass. Independently ran 20 differential probes against /tmp/ripgrep-14.1.1/target/release/rg with deterministic --sort path. Fifteen match; five mismatches produce the following three grounded core findings.

## Unicode complemented classes inside brackets

Expected: [\W]+ must select only the punctuation line; [\D]+ must exclude the line containing only Unicode decimal digits.

Observed: [\W]+ selects every line and [\D]+ also selects １２٣. Standalone \W and \d controls match the reference.

## Unicode regex word boundary

Expected: \bcat\b must reject cat followed by a combining acute mark, with exit 1.

Observed: Candidate selects cat followed by U+0301 and exits 0; its -w variants correctly reject the same word.

## Regex class syntax

Expected: \p{Greek}+ selects αβ and [[:alpha:]]+ selects the ASCII-letter-containing lines, with exit 0.

Observed: Both valid ripgrep character-class patterns produce invalid-regex diagnostics and exit 2.

Evidence: probes.json contains complete fixture text, actual argv, statuses, stdout, and stderr. Combining-mark -w/-wi/-wo/-wv, cross-file context separators, -o with before/after context, and rooted/directory-only .ignore probes all match. File ordering was normalized using the required --sort path control before evaluating context; unsorted order is not a finding. No candidate edits or out-of-scope artifact inspection.
