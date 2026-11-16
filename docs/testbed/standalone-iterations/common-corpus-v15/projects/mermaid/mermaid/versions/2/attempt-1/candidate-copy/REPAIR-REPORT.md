# Repair report

Both failures (mermaid-renderer / flow) had the same failure class: statement tokenization split on semicolons before the parser could recognize a bracketed label. The resulting fragments produced an unclosed bracket error. Statement splitting now tracks double quotes and bracket depth so separators inside labels remain literal, while top-level semicolons still separate statements.

Related scope audited: mermaid-renderer / flow includes rectangle and diamond labels, quoted arrow tokens, repeated references, and ordinary labels; mermaid-renderer / errors requires rejection of malformed brackets; mermaid-renderer / isolation requires independent renders after errors. The scanner leaves bracket validation to the existing parser and maintains no state between calls. The retained mermaid-renderer / notes and direction cases were also rechecked for visibility.

Executed checks:

- `node --check artifact/renderer.js` — passed.
- `node /tmp/mermaid-repair-check.cjs` — passed rectangle and diamond semicolon cases, quoted arrow and semicolon with subsequent statements, unquoted semicolon, sequence loop and note, long flow label, malformed brackets, unknown diagram, and a successful independent render after failures.
- `node /tmp/mermaid-browser-check.mjs` — passed browser checks for both failing cases and the retained short and long loop, right-note, and vertical-flow visibility cases. These are equivalent targeted checks rather than executions of the supplied probe source verbatim.

No unresolved limitation specific to this repair is known. Other grammar outside the stated contract remains excluded; no claim is made that every possible input was tested.
