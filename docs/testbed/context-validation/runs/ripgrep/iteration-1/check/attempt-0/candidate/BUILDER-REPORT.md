# Builder report

Implemented a standalone Node ESM CLI in `index.mjs`. Run with `node /absolute/path/to/index.mjs [arguments]`; no install or build step is needed. `test.mjs` exercises the CLI through spawned processes and temporary fixture directories.

## Assumptions and resolutions

- The supplied README and all eight behavioral acceptance entries in `goals.json` govern the product; the context and submission metadata are reconstruction guidance rather than product APIs.
- The implementation uses JavaScript's Unicode regular-expression engine for the specified regular-expression subset, and applies Unicode letter, number, mark, and connector-punctuation classes for word boundaries.
- Directory traversal is sorted for deterministic output. `--sort path` also sorts the resulting file operands. Explicit files bypass hidden and ignore filtering; recursively encountered binary files are skipped unless `-a` is set.
- Ignore and glob handling implements common path, basename, `*`, `**`, `?`, character-class, negation, and directory patterns. `.gitignore` files are active inside a Git-marked tree and `.ignore` files are active independently. Parent directories above a supplied traversal root are not read, consistent with the accepted `--no-ignore-parent` harness control.
- CRLF input is treated as lines with CRLF terminators, and emitted lines use LF. This resolves the unspecified relationship between input CRLF and the required LF output.

## Validation

- `node --check index.mjs` passed.
- `node --test test.mjs` passed all six tests. Coverage includes regex and literal patterns, repeated patterns, Unicode word boundaries, inversion, counting and only-matching, context merging and separators, recursive traversal, hidden and ignore rules, globbing, sorting and filename controls, stdin, binary input, quiet mode, and error/status behavior.

## Limitations

This is the documented compatibility slice, not a complete ripgrep implementation. JavaScript regex and this lightweight ignore/glob implementation can differ from upstream in syntax and edge cases beyond the examples and scoped features, including advanced regex Unicode properties and full gitignore escaping/precedence semantics. Parent ignore files are not loaded. No external ripgrep executable or implementation library is used. Tests cover representative behaviors, not every possible option combination or filesystem edge case.
