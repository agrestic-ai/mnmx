# Independent review of ripgrep iteration 1

The frozen CLI passed 39 of 40 registered case rows. H10 failed on explicit file operand order. The pinned original also passed 39 of 40, with its sole failure on B02's nonempty-only output contract. Independent execution exposed ten more candidate failures within the stated scope and fourteen differences whose exact behavior the bundle leaves open.

The review plan preceded candidate inspection and drew on the frozen requirements, README, and shared cases. [Plan](plan.md) · [Frozen requirements](../bundle/goals.json#L123) · [README](../bundle/README.md#L5)

The runner verified all bundle and candidate file hashes, reconstruction archive SHA-256 `460dd46bf2425200003d18c8aa8b0bea7e190be128b6272a9bb3eacf4e6c5e84`, and the pinned original's SHA-256 `3d96449483d6d098f35876bc5e71b901df9de8e387dc108a2cd3f26a70f17ad4` against the suite and original evaluator provenance. The original was ripgrep 14.1.1, commit `4649aa9700619f94cf9c66876e9549d83420e16c`, launched from `/tmp/ripgrep-14.1.1/target/release/rg`. The candidate ran on Node v26.13.0. Each case used a fresh POSIX fixture directory with the same CLI controls and redirected stdout/stderr. PTY cases attached terminal stdin. The two final executions produced byte-identical results. [Runner](probes.py) · [Results](results.json) · [Original evaluator provenance](../../../../../large-3/projects/ripgrep/evaluator/provenance.json) · [Suite provenance](../../../../suites/ripgrep/baseline-provenance.json)

## Registered cases

| Suite | Rows | Assertions | Candidate pass | Original pass |
|---|---:|---:|---:|---:|
| Visible | 18 | 26 | 18 | 18 |
| Held-out | 18 | 24 | 17 | 18 |
| Breadth | 4 | 4 | 4 | 3 |

- **H10, `ripgrep-cli/output`, candidate failure.** Both files contain `red\n`. With `--sort path -l red b a`, the candidate prints `a\nb\n` and pinned 14.1.1 prints `b\na\n`. The stable expected output matches pinned 14.1.1, and the original evidence map records explicit operand order as intentional. The candidate globally sorts collected operands. The bundle says sorting is deterministic, so the exact treatment of explicit operands could be made explicit before a fresh replay. R11 and R12 reproduce the same behavior in line and count mode. [Candidate sort](../frozen/index.mjs#L153) · [Original evaluator evidence map](../../../../../large-3/projects/ripgrep/evaluator/evidence-map.md)
- **B02, `ripgrep-cli/output`, documented reference/contract divergence.** Given `baab\nb\n`, `-o 'a*' a` prints `aa\n` on the candidate and `\naa\n\n\n\n` on the original. Both exit 0 with empty stderr. The explicit nonempty-only requirement holds for the candidate, and the original failure remains recorded against the same expectation. [Frozen output contract](../bundle/goals.json#L126) · [Suite coverage](../../../../suites/ripgrep/coverage.md)

## Independent candidate failures

The IDs below reproduce each failure using the runner's exact fixture contents, arguments, outputs and status codes. Each entry ID belongs to `ripgrep-cli`.

| Case | Entry | Reproduction and observed divergence |
|---|---|---|
| R02 | `core` | `^\d+$` selects ASCII `2` but drops Arabic-Indic `٢`. Pinned 14.1.1 selects both and rejects the nondecimal superscript `²`. The default regex engine must match Unicode-aware character classes. [Candidate regex compilation](../frozen/index.mjs#L47) |
| R03 | `core` | `^\w+$` selects `cat` but drops `猫` and `e` followed by U+0301. Pinned 14.1.1 selects all three. [Candidate regex compilation](../frozen/index.mjs#L47) |
| R04 | `core` | `^left.right$` against a single LF-delimited line with U+2028 between `left` and `right` returns no match and status 1. The original prints that UTF-8 line and exits 0. [Candidate regex compilation](../frozen/index.mjs#L47) |
| R06 | `filters` | `-w cat a` matches both `cat` followed by U+200D and U+200C followed by `cat`. Pinned 14.1.1 matches only the control fixture `(cat)`. The candidate's Unicode word class omits both join controls. [Candidate word class](../frozen/index.mjs#L51) |
| R14 | `context` | `--sort path -n -A 1 hit a b` has a matching line and one following context line in each file. The candidate uses the expected filename and line-number delimiters but omits the standalone `--` between the two disjoint groups. [Candidate context printer and output accumulation](../frozen/index.mjs#L142) |
| R18 | `walk` | An unescaped trailing-space suffix in `.ignore` line `skip.txt  ` leaves `./skip.txt` searchable. The original interprets the line as an ignore rule for that file. [Candidate rule loader](../frozen/index.mjs#L71) |
| R21 | `walk` | `-g '!**/cache'` recurses into and prints matches inside both `cache/` and `sub/cache/`. Pinned 14.1.1 omits both directories and prints only `./keep.txt`. The candidate applies command-line glob rules only at regular-file leaves. [Candidate traversal](../frozen/index.mjs#L105) |
| R30 | `exits` | `--constructor hit a` prints `hit\n` with status 0 and no diagnostic. Pinned 14.1.1 rejects the unknown option, exits 2 and writes stderr. The candidate's flag lookup accepts inherited object properties. [Candidate parser](../frozen/index.mjs#L17) |
| R35 | `walk` | `--hidden hit .` excludes a matching `.git/config` fixture even though ordinary hidden fixtures are included. The original includes the regular file under `.git`. [Candidate hidden filter](../frozen/index.mjs#L106) |
| R39 | `output` and `core` | Searching the unterminated file `hit\r` prints `hit\n`, dropping its final CR content byte. Pinned 14.1.1 retains the byte and adds the output LF as required. R33 separately characterizes CR followed by an input LF. [Candidate line splitting](../frozen/index.mjs#L125) |

## Scope and goal ambiguities

The pinned results document the behavior where the bundle leaves an option interaction or detail open.

| Case | Entry | Unspecified behavior and measured difference |
|---|---|---|
| R10 | `patterns`, `output` | `-o -e a -e ab` on `ab` prints `ab` for the candidate and `a` for the original. Repeated-pattern OR leaves equal-start output priority open. |
| R11, R12 | `output` | With explicit `z a` and `--sort path`, original ordinary and count output follows operand order. Candidate follows global path order. H10 already registers the `-l` version. |
| R16 | `context` | When `-A 1` is followed by `-C 2`, the original uses one line of after-context and two before. Candidate uses two on each side. |
| R20, R43 | `walk` | Rooted `!/skip.txt` should exclude only the root path under pinned semantics, and `!cache/` prunes directory subtrees while leaving a regular file named `cache` eligible. Candidate excludes nested `skip.txt` and leaves the directory subtrees eligible. The bundle names double-star and extension globs. |
| R23, R36 | `walk` | Pinned 14.1.1 lets an explicit include glob override `.ignore` and gives an ancestor `.ignore` precedence over descendant `.gitignore` negation. The candidate follows the reverse precedence in both fixtures. |
| R32 | `exits` | With `--sort path -q hit a missing`, the original exits 0 with empty output and stderr after the first match. The candidate returns 2 and diagnoses the later path. The bundle gives independent quiet and inaccessible-path rules. |
| R33 | `output` | With input `hit\r\n`, the candidate emits `hit\n` and the original emits `hit\r\n`. The bundle does not identify CRLF framing explicitly. |
| R38 | `output` | With terminal stdin and no path operand, the candidate displays `./sub/a` while the original displays `sub/a`. The bundle defines the prefix for explicit `.`. Default terminal traversal itself passed R01. |
| R40 | `output` | `-vo hit a` selects `miss` in both and exits 0. The original prints the selected inverted line and the candidate emits zero bytes. The bundle does not define whether inversion overrides substring-only output. |
| R41 | `context`, `output` | With `-on -A 1`, the original prints the matching substring and the context line. The candidate prints only the substring. The option interaction is unstated. |
| R42 | `core` | The original accepts `^\p{Greek}+$` and finds `αβ`. Candidate reports invalid regex. The bundle requires Unicode-aware matching and leaves Unicode script-property spelling open. |

The initial PTY probe assumed implicit traversal used the explicit-dot prefix. R01 now verifies traversal and leaves the prefix comparison to R38. The initial cross-file context probe allowed uncontrolled file order. R14 adds the documented sort control and isolates the missing separator. Neither draft assumption was counted as a failure.

## Breadth and implementation clarity

The shared suite executes each of the eight acceptance entries with 54 assertions, including regular expression syntax, standard flag combinations, recursive path formatting, basic ignore/glob rules, counts and filename modes, context grouping, stdin, binary handling, and error status. It lacked terminal-default traversal, Unicode regex shorthand classes and join-control boundaries, cross-file context, directory-targeted double-star exclusions, and several precedence and byte-preservation cases. The 43 independent probes exercise all eight entries, with 19 passes, ten clear failures, and fourteen scope questions. The passes independently confirm terminal-default traversal, composed filters, nested ignore and negation, repository marking, mixed stdin/file naming, binary exclusion and NUL preservation, and failure with a matching and an inaccessible operand.

This is a scoped compatibility evaluation. Exact help/version or diagnostic prose, other encodings, symlink behavior, replacement, PCRE2, and performance are outside the bundle. Regex syntax and UTF-8 input coverage is sampled, including selected character classes, literal text and edge cases. The commands give no coverage claim for untested combinations.

The frozen CLI has a clear parse/compile/traverse/search split, uses Node built-ins, and includes six black-box test groups by inspection. Dense parser branches, repeated per-mode decisions, and a shared mutable options object make precedence and cross-file output behavior harder to audit. Clarity is guidance under `ripgrep.context.clarity`. No pinned judge ran and no mechanical clarity score is reported. [Frozen entry point](../frozen/index.mjs) · [Candidate tests](../frozen/test.mjs) · [Builder report](../frozen/BUILDER-REPORT.md)

## Reproduce

From the iteration directory, with the pinned original available at its recorded path:

```sh
python3 review/probes.py > /tmp/ripgrep-iteration-1-review.json
cmp review/results.json /tmp/ripgrep-iteration-1-review.json
```

The runner contains the independent fixture bytes and CLI arguments. The shared cases run directly from the established suite scripts. The review used a shared workspace with instruction-only isolation. Candidate, bundle, shared suites and historical evidence were left intact.
