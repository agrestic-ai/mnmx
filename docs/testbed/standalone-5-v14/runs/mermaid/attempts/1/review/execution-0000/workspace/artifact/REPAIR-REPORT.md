# Repair report

All citations below refer to goal `mermaid-renderer`.

- `notes`, `sequence`: message recognition consumed arrow-like text in note and loop statements. Restricted message endpoints to identifiers, preserving note/loop text. Audited note over, dashed and self messages, and loop parsing.
- `notes`, `direction`, `flow`: fixed-width estimates underestimated wide glyphs in sequence notes and loop labels. Wrapped labels to shorter lines, reserved conservative note width, and placed loop text and subsequent content within the viewport. Flow wrapping now splits Unicode by code point rather than UTF-16 code unit. Audited long flow and note labels with retained browser checks.
- `errors`, `flow`, `isolation`, `api`: depth-only bracket tracking accepted mismatched pairs and quoted-label parsing accepted extra delimiters. Matched bracket types and required a complete quoted label. Audited unknown kinds and successful rendering after rejected input.
- `branches`: edge labels could be painted underneath nodes. Paint edge labels after nodes so shortcuts remain visible. The retained branch check measures actual pixels.

Executed evidence: `node --check artifact/renderer.js` passed. Executed every command in `repair-checks/manifest.json` via a Python concurrent subprocess runner; checks 0000 through 0013 each exited 0 and reported `status: pass`. Executed a Node VM sibling probe against the public API covering mismatched brackets, unknown diagram kinds, successful render after errors, Unicode at a wrapping boundary, note over, dashed and self messages, and loop text; all assertions passed.

Limitations: text sizing uses conservative character-based estimates rather than browser font measurement; the sibling probe verifies SVG content, while viewport and pixel evidence comes from the supplied Chromium checks. No behavior outside the scoped grammar was assessed.
