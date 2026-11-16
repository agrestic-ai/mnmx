# Repair report

## Failure classes and scope

- `jq-cli` / `arithmetic`, `access`, `construction`: syntax matching used token values without checking token types, so punctuation inside string literals became operators or delimiters. Matching now distinguishes literal tokens from syntax. Audited quoted punctuation in arrays and bracket keys, and keyword property access.
- `jq-cli` / `collection-builtins`, `construction`, `streams`: object field parsing stopped before pipes to avoid consuming field-separating commas. Field parsing now permits pipes while stopping at the field separator; nested parentheses retain normal comma semantics. Audited piped and parenthesized field expressions and stream precedence.
- `jq-cli` / `access`, `arithmetic`: bracket parsing accepted only an unparenthesized literal instead of a composed integer expression. It now parses and evaluates the bracket expression, including grouped unary minus. Audited negative indices and indexing empty constructors.
- `jq-cli` / `exit-errors`, `select-map`: the operator precedence table inherited JavaScript object properties, and operator keywords could be parsed as function names. Operator lookup now checks own properties, and invalid identifiers/operators are rejected during parsing, including in short-circuited branches. Audited inherited-property names and invalid short-circuited expressions.
- `jq-cli` / `input-output`, `exit-errors`: stdin splitting treated all JavaScript whitespace as JSON whitespace. It now recognizes only space, tab, carriage return, and line feed. Audited valid separators, invalid form feed between values, and multiple inputs. Input is parsed before evaluation, so an input parse failure produces a diagnostic and no results in this implementation; no broader output-on-error behavior is assumed.

## Executed checks

- `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("child_process"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8"}); console.log(c.file, r.status, r.stdout.trim(),r.stderr.trim())}'` — all 12 manifest commands executed, each exited 0 and reported pass, including all earlier passing checks.
- `node --input-type=module` with a `spawnSync`/`assert` sibling-case script — 10 cases passed: nested piped object fields, punctuation literals, grouped negative index, invalid operator after short circuit, inherited-property operator name, legal whitespace, form feed between JSON values, multiple input values, keyword property access, and parenthesized comma in a field.

## Limitations

The tested cases cover the supplied failures and related scoped operations, not every combination in the requirements. Features explicitly excluded by the requirements remain outside the implementation contract. No independent acceptance result is implied by these self-checks.
