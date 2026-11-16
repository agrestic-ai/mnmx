# Repair report

## Failure classes and scope

- `mermaid-renderer/notes`: note and loop text used character counts that underestimated wide glyphs, and loop labels were not wrapped to the available width. Note syntax was also tested after message syntax, allowing arrow-like note text to be parsed as a message. Note handling now precedes message handling, uses a conservative width, and loop labels wrap with vertical space reserved for all lines. Audited notes over participants, right-of notes, loops, self messages, and message order (`mermaid-renderer/sequence`).
- `mermaid-renderer/errors`: the flow lexer counted delimiters without checking their types, while a quoted label could swallow additional quotes. It now checks paired bracket types and rejects extra quote boundaries. Audited quoted literal arrows and brackets (`mermaid-renderer/flow`, `mermaid-renderer/isolation`) and subsequent renders after errors (`mermaid-renderer/api`, `mermaid-renderer/isolation`).
- `mermaid-renderer/branches`: edge labels were painted before nodes and could be covered by an intermediate node. They are now painted after nodes. Audited branch edges and labels alongside directional layout (`mermaid-renderer/direction`). Flow label sizing was made conservative for wide glyphs as well.

## Executed checks

- Executed every `checks[].command` from `repair-checks/manifest.json` using Python `subprocess.run` with four workers. All twelve commands exited 0 and reported `status: pass` (0000 through 0011), including all previously passing checks.
- `node --check artifact/renderer.js`: passed.
- Ran a Node VM sibling probe against `artifact/renderer.js`: mismatched and unclosed delimiters and unknown kinds rejected; subsequent renders of a note containing a dashed arrow, a loop with a self message and long label, and a quoted label with an arrow and ampersand succeeded. This probe checked SVG content and rejection, not visual bounds.

## Limitations

Text widths are conservative estimates rather than browser font measurements; the retained browser checks provide the executed evidence for the supplied wide-label cases. The implementation remains limited to the grammar in the requirements.
