# Independent review: fail

Read all bundle files before candidate inspection and wrote plan first. Inspected all three frozen candidate files and mechanical results (18 visible entries pass). Implementation uses only Node fs/path and JavaScript regex; no prohibited ripgrep wrapper/dependency was found.

Executed 20 fresh actual CLI comparisons against /tmp/ripgrep-14.1.1/target/release/rg using temporary fixtures. Full argv, fixture contents, stdin, stdout, stderr, status and working directory are in evidence.json. reproduce.py records the independent harness. Five findings below are grounded in explicit frozen acceptance.

1. **core**: Expected Unicode-aware \d+ matches Arabic-Indic digit ٣ as well as 123 (evidence cases 0,1). Observed Candidate omits ٣ for both \w+ and \d+; original emits it. Requirement: Regex supports anchors, alternation, grouping, character classes, quantifiers and Unicode-aware matching. Scope: These are ordinary single-line Unicode regex character classes in small UTF-8 regular files, with no excluded regex feature.

2. **filters**: Expected -w a on a followed by combining acute accent selects nothing, status 1 (case 2). Observed Candidate prints a plus combining acute accent and exits 0; its word boundary excludes Unicode marks. Requirement: -w Unicode word boundaries Scope: Combining marks are Unicode word constituents; this is the expressly required Unicode word-boundary option on a small UTF-8 file.

3. **context**: Expected -n -C 1 cat a b separates the context blocks from distinct files with standalone -- (case 5). Observed Candidate concatenates both file blocks without --. Requirement: merge overlapping groups and separate disjoint groups by --. Scope: Two explicit UTF-8 files and supported line-number/context options produce disjoint groups; no excluded feature is used.

4. **walk**: Expected Directory-only .ignore rule onlydir/ must leave regular file onlydir searchable; anchored /ignored in sub/.ignore ignores sub/ignored but retains sub/deeper/ignored (case 7). Observed Candidate omits both the regular file onlydir and sub/deeper/ignored. Requirement: During recursive traversal skip hidden entries and respect .ignore Scope: Directory-only and rooted rules are basic local .ignore behavior, expressly required; only global ignore files and other listed features are excluded.

5. **context**: Expected -n -C 1 -o cat a emits context lines 1-zero and 3-two around 2:cat (case 10). Observed Candidate emits only 2:cat and discards requested context. Requirement: Support -A N, -B N and -C N context Scope: This composes two explicitly supported output/context options on a small UTF-8 regular file, without any excluded feature.

Other observed differences, not needed for verdict: CRLF content is normalized; overlapping repeated patterns under -o prefer longest rather than first pattern; -o/-v prints no selected contents; POSIX named classes are rejected. Quiet-mode error precedence differs but the acceptance explicitly requires exit 2 for inaccessible paths, so it is not reported as a failure. Unsorted traversal order differences are not findings. No held-out, other evaluator, history or original source files were inspected.
