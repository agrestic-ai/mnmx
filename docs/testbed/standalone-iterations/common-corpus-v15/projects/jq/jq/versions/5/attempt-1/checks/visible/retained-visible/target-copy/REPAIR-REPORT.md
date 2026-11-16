# Repair report

## Failure classes and scope

- `jq-cli` / `streams` and `collection-builtins`: the parser gave pipe higher precedence than comma, causing comma branches after a pipe to receive the original input. Pipe now consumes comma expressions on each side. Object field values use a comma-delimited parsing context, preserving `construction` field boundaries; parenthesized expressions retain full stream syntax.
- `jq-cli` / `exit-errors` and `input-output`: the input scanner used JavaScript's broad whitespace class instead of JSON's four whitespace characters. It now recognizes only space, tab, carriage return, and line feed between JSON values; JSON.parse validates each extracted value.

## Related behavior audited

The stream change was checked with iteration, arithmetic branches, Unicode string length and identity, a comma on the left of a pipe, and piped object fields (`jq-cli` / `streams`, `arithmetic`, `collection-builtins`, `construction`). Input checks covered all four JSON whitespace characters, form feed and vertical tab before values, form feed between values and inside an object, and a valid invocation after malformed invocations (`jq-cli` / `input-output`, `exit-errors`). The CLI processes each invocation independently; no persistent process state was assumed.

## Executed checks

- Executed every `checks[].command` from `repair-checks/manifest.json` via Node's `spawnSync`: all six processes exited 0 and each reported `status: pass`, including all formerly passing checks.
- Ran a Node assertion script invoking `node artifact/index.mjs -c FILTER`: `[.text | length, .]` on `{"text":"A😀"}` yielded `[2,"A😀"]`; `[.[] | . * 2, . + 1]` on `[1,2]` yielded `[2,2,4,3]`; `{x: .a | .b, y: .c}` yielded the expected object; and `[1,2 | .+10]` yielded `[11,12]`. All assertions passed.
- The same script asserted successful input for each JSON whitespace character, nonzero exit and diagnostics for the malformed control-character cases listed above, and success on a subsequent valid invocation. All assertions passed.

## Limitations

Evidence covers the supplied probes and focused sibling cases, not every possible combination in the specified subset. Exclusions in the requirements remain outside scope.
