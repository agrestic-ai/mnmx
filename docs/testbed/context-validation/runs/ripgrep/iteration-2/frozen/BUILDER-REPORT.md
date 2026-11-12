# Builder report

Implemented a standalone Node ESM command-line search tool in `index.mjs`. It parses the scoped flags, searches explicit files, standard input and recursive directories, applies ignore and glob rules, and emits matching, context, count or filename output with status codes.

## Assumptions and ambiguities

- Files are small UTF-8 files, as stated in the charter. Traversal sorts directory entries for deterministic output even without `--sort path`.
- Explicit paths preserve their supplied order. Directory symlinks and non-regular entries are not followed.
- Command-line inclusion rules override ignore rules for the matching entry; excluded directories are pruned.
- Zero-width matches select a line but produce no `-o` output, as required by the nonempty substring contract.

## Validation

Run `node --test test.mjs` from this directory. The six behavioral tests passed. They cover Unicode and CR preservation, stdin, ordered patterns, word and whole-line filters, inverted and count output, context merging, ignore/glob and hidden traversal, error status and quiet short-circuiting, binary text, and operand ordering.

## Limitations

The implementation targets the stated slice, not all ripgrep options or regex grammar. It uses JavaScript regular expressions with translations for the scoped Unicode shorthand and common script properties, so obscure Rust-regex syntax and Unicode property aliases can differ. Ignore/glob handling covers the specified common forms and does not claim the entire gitignore grammar. The test suite is focused rather than exhaustive; exact diagnostic text is intentionally not reproduced.
