# Repair report

## Failure class and scope

`mermaid-renderer/notes`: sequence message recognition preceded loop recognition, so a loop declaration containing an arrow and colon was interpreted as a message. The parser now excludes loop declarations from message recognition, preserving the entire declaration label for the loop parser. This applies to message-like punctuation generally, including dashed arrows, rather than a particular label.

Related behavior audited: notes containing message punctuation and loop label wrapping (`mermaid-renderer/notes`); ordered and self messages within loops (`mermaid-renderer/sequence`); asynchronous rejection followed by a successful render (`mermaid-renderer/errors`, `mermaid-renderer/api`, `mermaid-renderer/isolation`). The implementation still uses conservative estimated text widths; actual visual evidence is limited to the browser checks below.

## Executed evidence

- `node --check artifact/renderer.js`: passed.
- Executed every `checks[].command` in `repair-checks/manifest.json` with Python `subprocess.run` and four workers. All 13 commands (0000–0012) exited 0 and reported `status: pass`, including the failing loop punctuation probe and all retained checks.
- Ran a Node VM sibling probe loading `artifact/renderer.js`: dashed-arrow and ampersand loop labels, an 80-character loop label, enclosed dashed and self messages, and a note containing arrow punctuation retained their content; an unknown diagram rejected and a subsequent render succeeded. This probe checked SVG content, not visual bounds.

## Limitations

Width estimates are not font measurements. The retained browser probes establish visibility for their tested labels; the sibling content probe does not establish visual bounds for every possible 80-character label. Only the scoped grammar is implemented.
