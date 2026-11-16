# Repair report

Failure classes and scope:

- `jq-cli` / `arithmetic`, `access`, `input-output`: the lexer character class interpreted the minus as a range boundary, preventing both subtraction and unary negation, including negative indexes and filters beginning with minus. Minus is now an explicit character. Bracket indexes parse expressions so grouped negative indices compose.
- `jq-cli` / `construction`, `collection-builtins`, `streams`: object field parsing excluded pipe expressions to avoid consuming field separators. Field parsing now accepts pipes while treating an unparenthesized comma as the field boundary; parentheses retain normal stream parsing.
- `jq-cli` / `access`, `construction`: the empty-array constructor returned before postfix parsing. It now accepts the same indexing and iteration postfixes as other constructors.
- `jq-cli` / `input-output`, `exit-errors`: input tokenization treated all JavaScript whitespace as JSON whitespace. It now recognizes only JSON's space, tab, carriage return and line feed, allowing JSON.parse to reject other control characters.

Related behavior audited: dot adjacency and quoted keys (`access`), binary and unary arithmetic (`arithmetic`), constructor fields and stream precedence (`construction`, `streams`, `collection-builtins`), whitespace-separated input and malformed JSON (`input-output`, `exit-errors`). Input is parsed before filter evaluation, so malformed later input yields a nonzero status and diagnostic without partially evaluating earlier values; the contract does not specify partial output on failure.

Executed evidence:

- Ran every command in `repair-checks/manifest.json` via a Node script using `spawnSync(c.command[0], c.command.slice(1))`. All 11 commands exited 0 and reported pass, including all earlier passing probes.
- Ran a Node `spawnSync` sibling-case harness against `node artifact/index.mjs -c FILTER`: the supplied mixed access and arithmetic cases, `-.value`, piped and parenthesized object fields, and direct empty and negative constructor indexes all passed expected JSON comparisons.
- The same harness tested tab/newline-separated input (exit 0, values 1 and 2) and form-feed and vertical-tab separators (exit 2 with diagnostics). These are executed observations, not assumptions.

Unresolved limitations: the implementation remains limited to the explicit requirements and exclusions in the supplied bundle; no independent acceptance suite was available. The checks above do not prove all possible combinations.
