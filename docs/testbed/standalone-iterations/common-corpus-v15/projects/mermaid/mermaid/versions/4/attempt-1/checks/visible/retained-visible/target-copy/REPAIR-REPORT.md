# Repair report

Failure class: sequence note layout estimated line width too narrowly for wide glyphs, while wrapping at 35 characters and capping the note box width. Thus the right-hand note text could extend beyond the SVG viewport. Scope: `mermaid-renderer` / `notes`, ordinary note labels up to 80 characters.

Changed note wrapping to 20 characters, sized boxes using a conservative per-character estimate, and allocated vertical space using the same wrapping. Audited related `mermaid-renderer` / `notes` behavior for right-of and over notes, long unbroken and spaced labels, subsequent messages, and loops; `mermaid-renderer` / `isolation` and `errors` for a successful render following a rejection; and `mermaid-renderer` / `direction` and `flow` through the retained checks. The renderer remains an approximate text layout; the conservative width is an estimate rather than a measurement of every possible browser font or Unicode glyph.

Executed evidence:

- `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("child_process"); for(const c of m.checks){let r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8"}); console.log(c.file, r.status, r.stdout.trim(),r.stderr.trim())}'` — all six manifest commands exited 0 and reported pass, including the original failure and all earlier passing checks.
- `node /tmp/mermaid-sibling-check.mjs "$PWD/artifact"` — initially failed to launch Chromium because the browser path was set after the static import.
- `PLAYWRIGHT_BROWSERS_PATH=/tmp/agrestic-deep-browsers node /tmp/mermaid-sibling-check.mjs "$PWD/artifact"` — passed visibility and following-message checks for 80 wide unbroken characters and spaced labels in right-of and over notes, and passed a render-after-error isolation check.

The sibling checks exercise examples, not every possible font or label. No independent acceptance result is claimed.
