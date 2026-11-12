# Builder report

Implemented a standalone Node ESM command-line search program in `index.mjs`. It supports recursive traversal, line and substring output, context, multiple and literal patterns, stdin, filtering, glob and local ignore rules, and the requested exit statuses. No ripgrep executable or implementation is used.

Validation: `node self-test.mjs` passes. The test exercises recursive paths, ignores and hidden files, regex and literal patterns, context, counts, NUL handling, stdin, quiet mode, and invalid patterns.

Assumptions and limitations: matching uses JavaScript's Unicode regular expression engine, so syntax or Unicode semantics specific to Rust's regex engine may differ. Ignore and glob matching cover common path patterns, but do not implement every gitignore escaping or precedence nuance. Output is buffered in memory, consistent with the small-file scope.
