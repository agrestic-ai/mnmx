# Repair report

Failure class: the stdin JSON stream scanner used JavaScript's broader `\s` character class as a separator, accepting characters such as form feed that JSON does not permit as whitespace. The scanner now recognizes only space, tab, carriage return, and line feed both before values and at scalar boundaries; JSON.parse continues to validate each value.

Scope audited: jq-cli / input-output (whitespace-separated inputs), jq-cli / input-modes (slurp), and jq-cli / exit-errors (malformed input and diagnostics). Checked invalid characters before, between, after, and inside values; valid JSON whitespace and escaped control characters; and a subsequent independent invocation after failure. The CLI parses stdin before evaluation, so the checked malformed inputs produced no output. No claim is made about unspecified partial-output behavior.

Executed checks: ran every command in repair-checks/manifest.json using Node spawnSync. All six commands exited 0 and reported pass: 0000-c57e3ffd4a962d0d.mjs, 0001-1d62aa57ac89f46e.mjs, 0002-1c0b0a1f8c1837d0.mjs, 0003-677d838d6e2caee8.mjs, 0004-2b43a021d83614f4.mjs, and 0005-155ab046a24c8b7d.mjs.

Also executed a Node spawnSync sibling-case script against `node artifact/index.mjs -c .` (with `-s` for the slurp case): space/tab/CR/LF separated values succeeded; form feed prefix, suffix and inside an object, vertical tab between numbers, and form feed between slurped numbers failed with diagnostics; an escaped form feed string and a valid invocation after failure succeeded.

Limitations: these checks cover the reported scanner failure class and retained probes, not every possible JSON or filter combination. Other behavior remains subject to the supplied requirements and existing builder report.
