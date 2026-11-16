# Repair report

## Failure classes and scope

- `jq-cli` / `input-output`, `exit-errors`, `access`: the end-of-input marker shared the spelling and recognition path of an identifier. A bare identity therefore became an access, and `. EOF` could be accepted as end of program. Tokens now distinguish identifiers and actual end-of-input; adjacent keyword property names remain valid. Audited multi-value identity, last-result exit status, invalid filters, malformed input, and error diagnostics.
- `jq-cli` / `construction`, `collection-builtins`, `streams`: token names for string literals and identifiers collided, corrupting identifier keys; field parsing also excluded pipes. Identifier tokens are distinguished from literals, and field expressions accept pipes while treating unparenthesized commas as field separators. Audited quoted and identifier keys, arithmetic in fields, and comma/pipe stream behavior.
- `jq-cli` / `access`: index parsing only accepted bare numeric tokens. Parenthesized integer indices now use the same access path. Audited negative indices, nested access, quoted keys, and property adjacency.
- `jq-cli` / `input-output`, `exit-errors`: JavaScript whitespace recognition accepted characters outside JSON whitespace. Input separation now accepts only space, tab, carriage return, and newline. Audited valid whitespace, malformed input, and subsequent independent invocations after errors.

## Executed checks

- Executed every `checks[].command` from `repair-checks/manifest.json` using Node `spawnSync` and the exact command arrays. All eight returned process status 0 and reported `pass` after the repair, including the three previously passing checks.
- Executed a Node assertion script invoking `node artifact/index.mjs` for multi-input identity, `-e` false and empty results, piped object fields and identifier/quoted keys, keyword properties, grouped negative index, comma/pipe collection, invalid JSON and syntax, division by zero, chained comparisons, invalid dot adjacency, invalid form feed, and valid JSON whitespace. All assertions passed (14 case groups).

## Limitations

Evidence covers the stated cases and retained probes, not an exhaustive proof of all compositional programs. Behavior outside the requirements remains excluded; no assumptions about held-out checks were verified.
