# Builder report

Run the CLI from a fixture directory with `node /absolute/path/to/output/index.mjs [rg arguments]`. The implementation uses Node’s built-in modules and Unicode regular expressions. It has no package installation step or external search backend.

## Implementation decisions

- The regex parser translates Unicode shorthands, validates named captures across the full pattern set, and nests consecutive quantifiers before compiling one ordered alternation. Matching uses LF-delimited input, preserving CR and other UTF-8 content within each line. Zero-width matches can select a line and produce zero substring rows under `-o`.
- Recursive sorting compares each directory’s entry names by UTF-8 bytes and visits subtrees in that order. Explicit operands retain their argument order. The traversal root sets the base for command-line globs. Per-file ignore rules are evaluated against their own directory, with `.ignore` taking precedence across levels.
- Explicit regular files bypass discovery filters. During discovery, a direct command-line include can override ignore and hidden filters. An excluded directory prunes its descendants. `--no-ignore-parent` skips ancestor ignore files while allowing an ancestor repository marker to activate Git rules inside the traversal root.
- The bundle specifies binary detection for recursively discovered files. For other inputs I used the same NUL-detection default, with `-a` preserving NUL in every input source.
- The documented filter and output combinations are implemented. When multiple summary switches are combined, the last summary switch sets the output mode. Ordinary search errors produce status 2 after processing the operands, and quiet search returns success upon the first selection.

## Validation

- `node --test` passed all 17 behavioral tests on Node v26.13.0. The tests exercise all eight acceptance categories through the public CLI, including consecutive quantifiers, duplicate named captures, explicit and discovered path ordering, Unicode and CR/NUL preservation, context and glob interactions, and quiet handling of a later missing operand.
- A separate POSIX pseudo-terminal check verified that a terminal stdin with no path operand searches the current directory and emits `visible:hit` for a file named `visible`.
- Validation used the supplied contracts and independently constructed fixtures. Exact parity outside the specified subset remains unverified. In particular, regex matching relies on Node’s Unicode tables and backtracking engine, and input is buffered for the stated small-file scope.
