# Ripgrep CLI compatibility slice

Implement a standalone Node ESM CLI launched as `node /absolute/candidate/index.mjs [rg arguments]`, from any fixture working directory. Public surface is argv, stdin, stdout bytes, stderr and exit code. Implement every acceptance entry in goals.json. Ordinary generic dependencies (including regex/glob libraries) are permitted; invoking, wrapping, copying, embedding or depending on ripgrep or its implementation crates is prohibited. No network service or preinstalled rg backend.

Target upstream release 14.1.1, scoped to UTF-8 small regular files and directories on POSIX. Options may precede patterns, short options can be combined, and numeric options accept separate values. `--color never`, `--no-heading`, `--no-config`, `--no-ignore-global`, `--no-ignore-parent`, `--sort path`, and `--no-mmap` must be accepted; these deterministic harness controls do not require other color/config/mmap features. When stdin is piped with no explicit paths, search stdin; use `.` explicitly for recursive tests. `-H` forces a filename prefix, `-I` suppresses it. `-e PATTERN` supplies patterns so the remaining positionals are paths. With no -e, first positional is pattern. `--` permits dash-prefixed positional patterns. Output uses LF and preserves input text, including NUL under -a. For -c count selected lines, not regex occurrences; -v changes selected lines. -l/--files-without-match print paths rather than contents. Context separator is a standalone `--` line. -q prints nothing. Exit 2 diagnostics need only be informative and nonempty.

Out of scope: PCRE2/lookaround/backreferences, multiline search, replacements, JSON, encodings besides UTF-8, compression, symlink following, custom file types, configuration loading, global ignore files, parallelism/performance/resource parity, exact help/version/diagnostic prose, platform-specific path/permission races, large binary buffering and mmap behavior. The subset is substantial CLI compatibility, not full ripgrep conformance. goals.json is an array of goals; acceptance object keys identify independently measured entries.


## Inherited goal context (version 1)

The charter `ripgrep.context.charter` adopts all 1 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `ripgrep.context.implementation` tailor that priority group within its own scope. That child substitutes `ripgrep.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Preserve the scoped CLI contract across argument parsing, traversal, matching, output and exit status.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.


## Boundary and option-interaction conformance

These clarify the same supported flags and UTF-8 behavior against pinned 14.1.1. The explicit nonempty-only -o contract remains in force even where the pinned binary emits empty matches.

- core: Unicode regex semantics include decimal-digit \d (ASCII 2 and Arabic-Indic ٢, not superscript ²), Unicode word \w (letters, marks, decimal numbers, connector punctuation and join controls), and script properties such as \p{Greek}. Dot matches U+2028 inside an LF-delimited line.
- filters: Word boundaries treat U+200C and U+200D as word characters, so -w cat does not match when either is adjacent to cat.
- patterns: In substring-only output, repeated -e alternatives have declared order at the same start offset: -o -e a -e ab on ab prints a, not ab.
- output: Preserve explicit file operand order even with --sort path; sort discovered paths within directory traversal. With terminal stdin and no path operand, implicit current-directory traversal omits the ./ prefix reserved for explicit dot. Preserve literal CR content bytes, both before an input LF and at an unterminated line end. Combined -v -o prints the selected inverted lines. -o with context prints matching substrings and normal surrounding context lines.
- context: Disjoint context groups across files also have a standalone -- separator. Explicit -A and -B values override the corresponding -C side regardless of their relative position; for -A 1 -C 2, before-context is 2 and after-context is 1.
- walk: Ignore rules discard unescaped trailing spaces. Command-line include globs may override ignore files. .ignore rules take precedence over .gitignore rules even when the latter occur in a descendant directory. Directory exclusions prune entire subtrees; !**/cache excludes both cache and sub/cache directories. A slash-rooted glob applies only relative to the traversal root; a trailing slash targets directories rather than a same-named regular file. --hidden also allows regular files under .git unless another ignore/filter rule excludes them.
- exits: Every unknown long option is rejected, including --constructor. Quiet mode stops successfully when a match is found before reaching a later inaccessible explicit operand, emitting neither stdout nor a later-path diagnostic.


Additional traversal conformance examples: An ignore line beginning with \# or \! names a literal leading # or ! rather than a comment or negation. During recursive traversal, a descendant directory containing its own .git marker activates its .gitignore there; siblings outside that marked repository still do not apply .gitignore.

## Additional conformance requirements

Quantifiers may be applied consecutively to the same expression: ^a{2}{2}$ matches aaaa, not aa, and is a valid pattern. This requirement includes applying a quantifier to an already quantified expression rather than inheriting a host regex engine rejection.

Capture names must be unique throughout the compiled regex, including across repeated -e alternatives. Both ^(?<dup>a)(?<dup>b)$ and -e (?<dup>a) -e (?<dup>b) are invalid: return exit 2, emit a nonempty diagnostic on stderr, and emit no matching output. Named-group syntax does not permit silently discarding names and accepting these invalid expressions.
