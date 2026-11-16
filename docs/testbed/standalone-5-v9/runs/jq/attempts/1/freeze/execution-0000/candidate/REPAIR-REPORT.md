# Repair report

- `jq-cli` / `streams`, `collection-builtins`, `construction`: Pipe previously bound more tightly than comma, causing the right branch of a comma to receive the original input rather than each piped value. Changed the grammar so comma binds within a pipe operand; object field values use a comma-delimited variant, while parentheses and arrays retain full expressions. Audited iteration, nested pipes, array collection, and object-field separators.
- `jq-cli` / `access`, `select-map`: The adjacency check interpreted a separated `and` or `or` after identity as a detached property. Allow those operator tokens after identity, while retaining adjacency for property names and allowing adjacent keyword properties. Audited truthiness, short-circuit behavior, keyword property access, and detached non-keyword properties.
- `jq-cli` / `input-output`, `exit-errors`: The input scanner used JavaScript whitespace rather than JSON whitespace, accepting form feed and other invalid separators. Restricted separators to space, tab, carriage return, and line feed. Audited leading and inter-value whitespace and error diagnostics. Inputs are parsed before evaluation, so malformed later input produces no evaluated results; no additional streaming error behavior was assumed.

Executed checks:

- Read `repair-checks/manifest.json` and executed all six exact `checks[].command` arrays using Node's `spawnSync`. All commands exited 0 and reported `status: pass` (files 0000 through 0005).
- Executed a Node assertion script invoking `node artifact/index.mjs -c FILTER` for the reported Unicode length and logical expressions, piped comma streams, piped object fields, adjacent keyword properties, truthy identity, nested comma streams, and all four valid JSON whitespace characters. All assertions passed.
- The same script checked form feed before and between values, vertical tab, nonbreaking space, detached `. EOF`, and division by zero on evaluated boolean branches. All exited nonzero with diagnostics as expected.

Limitations: This is the scoped subset in the requirements, not the full jq language. The executed checks cover the repair and related boundaries; they do not establish exhaustive conformance for every possible composition.
