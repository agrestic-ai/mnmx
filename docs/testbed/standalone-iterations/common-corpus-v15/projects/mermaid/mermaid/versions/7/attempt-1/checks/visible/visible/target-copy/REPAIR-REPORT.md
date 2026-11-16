# Repair report

## Failure classes and scope

- `mermaid-renderer / notes` and `mermaid-renderer / direction`: character-count width estimates underestimated wide glyphs; sequence margins also failed to account for notes extending to the right. This clipped note, loop and node labels, including ordinary sentences. The renderer now reserves a conservative per-character width and sequence margins for labels and participant headings.
- `mermaid-renderer / notes` and `mermaid-renderer / sequence`: message parsing ran before note parsing, so arrow syntax inside a note was treated as a message. Notes now take precedence.
- `mermaid-renderer / branches`: edge labels were painted before nodes, allowing a shortcut label to be obscured by a node. Edge labels now paint above node geometry.

Related paths audited: `mermaid-renderer / flow` quoted and Unicode labels use the same width calculation; `mermaid-renderer / direction` all four orientations use it; `mermaid-renderer / notes` right and over notes, loops and self messages use the same sequence layout; `mermaid-renderer / sequence` retains message order and solid/dashed arrows; `mermaid-renderer / api`, `errors`, and `isolation` share asynchronous rendering and per-call data. Existing malformed syntax rejection and quoted label parsing were left intact.

## Executed evidence

- Executed every `checks[].command` from `repair-checks/manifest.json` via Python subprocess, in manifest order. All 12 exited 0 and reported `status: pass` (0000 through 0011), including previously passing checks.
- `node --check artifact/renderer.js`: passed.
- `node /tmp/mermaid-sibling-check.cjs`: passed. This independently exercised all four directions with an 80-character label, right and over notes with arrow-like text, a dashed message, rejection of malformed input followed by a successful render, and isolation of the later result. These are structural assertions, not additional browser visibility measurements.

## Limitations

Widths are conservative estimates rather than browser font measurements and can produce large SVG viewports. The browser probes above provide observed coverage for their supplied labels and cases; the sibling checks do not establish pixel visibility for every font or input combination.
