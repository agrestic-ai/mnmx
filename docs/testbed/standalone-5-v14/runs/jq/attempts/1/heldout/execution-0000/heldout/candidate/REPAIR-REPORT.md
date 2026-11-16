# Repair report

Failure classes and scope:

- `jq-cli` / `input-output`, `exit-errors`, `access`: the end sentinel was a valid identifier, so identity consumed it as a property and read past the token array. A distinct sentinel fixes identity, property adjacency, exit status and error controls. Audited multiple inputs, keyword properties, malformed filters, and -e with false and empty results.
- `jq-cli` / `exit-errors`, `select-map`, `arithmetic`: the operator table inherited JavaScript prototype properties and unrecognized identifiers could survive parsing in a short-circuited branch. Operator lookup now checks own properties, and function names are validated at parse time. Audited malformed infix expressions, chained comparisons, short circuit syntax, division by zero, and Cartesian arithmetic.
- `jq-cli` / `construction`, `collection-builtins`, `streams`: object values used a precedence cutoff that excluded pipes. Parsing now stops at a field separator while permitting pipe expressions, retaining grouped comma expressions and array streams.
- `jq-cli` / `access`, `arithmetic`: bracket indices only accepted literal tokens and excluded grouped unary expressions. Bracket access now parses an expression and evaluates the resulting key against the input. Audited negative grouped indices, quoted keys, and empty constructor indexing.
- `jq-cli` / `input-output`, `exit-errors`, `input-modes`: the JSON stream scanner treated all JavaScript whitespace as JSON whitespace. It now accepts JSON's space, tab, CR, and LF only. Audited valid multi-value input and invalid control characters.

Executed checks:

- Executed every `checks[].command` from `repair-checks/manifest.json` with Node `spawnSync`; all 11 commands exited 0 and reported `pass`, including all previously passing checks.
- Ran a Node `spawnSync` sibling-case script invoking `artifact/index.mjs`: identity on two values; `-e` with false and empty; malformed JSON and filter; division by zero; chained comparisons; a piped object field; grouped negative indexing; keyword property access; an invalid function in a short-circuited branch; vertical-tab rejection and CR/LF/tab acceptance; and Cartesian addition. All produced their expected exit statuses and inspected outputs.
- `node --check artifact/index.mjs` passed.

Each invocation is a fresh process; the sibling checks exercised successful invocations after failures. No persistent state is maintained. These checks cover the stated examples and related paths, not every possible combination; no independent acceptance result is assumed.
