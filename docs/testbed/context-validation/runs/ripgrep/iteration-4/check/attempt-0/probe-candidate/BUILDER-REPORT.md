# Builder report

Run `node /absolute/path/to/output/index.mjs [rg arguments]` from the fixture directory. The CLI uses Node’s built-in filesystem and regex facilities. The test suite uses Python 3’s standard-library PTY helper for the terminal-stdin case.

## Checks

- Ran `node --check` for `index.mjs`, `options.mjs`, `patterns.mjs`, and `traversal.mjs`.
- Ran `node --test cli.test.mjs` on Node v26.13.0. All 14 behavioral cases passed. They invoke the public CLI and check stdout, stderr, and exit status across all eight acceptance areas.
- The first test run exposed an incorrect expected match in an anchored test and a BSD `script` invocation that needed a terminal of its own. I corrected the test expression and used a dedicated PTY for the child’s stdin.

## Interpretations

- I treated stdin backed by a pipe, socket, or regular file as redirected input. A terminal or `/dev/null` with no explicit path selects the implicit directory walk. An explicit `-` consumes stdin once.
- `--sort path` sorts discovered files by path bytes within each directory operand. The CLI processes explicit operands in the order given, including mixed directory, stdin, and file operands.
- An explicit file bypasses recursive filters. An include glob can override an ignore decision for the same entry. Excluding a directory prevents visiting its descendants.
- I applied `.ignore` rules ahead of `.gitignore` rules, then used the closest directory and last matching rule within a source. I used the nearest `.git` marker as the repository boundary for inherited gitignore rules.
- `-o` can produce no output for a selected line with only zero-length matches. Exit status still reflects the selected line. Where filename switches or summary modes are combined, the last switch of that kind wins.

## Known limits

- The regex translator covers the stated syntax and Unicode cases using the Unicode data shipped with Node. It does not reproduce every Rust regex extension, property alias, syntax diagnostic, or Unicode-version detail. Scoped inline flags require a Node version with ECMAScript regex modifier groups.
- For explicit files and stdin containing NUL without `-a`, the CLI uses a whole-input binary match decision and a short notification. Exact upstream behavior for these operands and large binary buffers is outside the exercised contract. Recursive binary skipping and `-a` byte preservation are covered by tests.
- Reads and sorted traversal buffer small inputs. The scoped checks do not establish streaming or resource parity for large inputs.
