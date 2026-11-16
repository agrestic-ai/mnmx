# Repair report

- `mermaid-renderer` / `flow`: Statement splitting treated semicolons inside quoted node labels as separators before parsing brackets. The parser now splits semicolons only outside quoted and bracketed content. Audited quoted rectangle and diamond labels, arrow-like text, escaping, statement separators, malformed brackets, and subsequent renders (`flow`, `errors`, `isolation`).
- `mermaid-renderer` / `direction`, `notes`: Character-count sizing underestimated wide glyphs, causing labels to overlap or leave the viewport. Layout now measures text in the SVG's configured font using canvas, with padding. This shared sizing covers flow nodes, sequence notes, loops and participant headings. Audited both horizontal and vertical directions, right-hand notes and loops (`direction`, `notes`, `sequence`).

Executed evidence:

- `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("child_process"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8",timeout:30000}); console.log(c.file, r.status, r.stdout.trim(), r.stderr.trim())}'` — all six manifest commands exited 0 and reported pass, including previously passing loop and Unicode checks.
- `PLAYWRIGHT_BROWSERS_PATH=/tmp/agrestic-deep-browsers node /tmp/mermaid-sibling-check.mjs` — passed wide-label separation and viewport checks for LR, RL, TB and BT, and rejection followed by a successful escaped quoted-label render. An initial invocation without the browser-path environment variable failed to locate Chromium; the corrected command passed.

Limitations: These checks exercise representative scoped cases, not every possible combination. Font measurement assumes the configured Arial/sans-serif SVG font is available consistently when the SVG is mounted; browser font substitution may vary across environments.
