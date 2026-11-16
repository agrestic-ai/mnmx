# Repair report

Failure class: `mermaid-renderer` / `direction` — flowchart layout estimated text width as eight pixels per character and capped node widths, whereas rendered Unicode glyphs can be wider. Sibling nodes were placed using these undersized boxes, allowing their text to intersect.

Change: measure each wrapped node label with a canvas using the SVG font and size, and allocate the measured width plus padding without the prior cap. Existing rank spacing then separates the actual node widths. Diamonds receive the same sizing before their shape multiplier.

Related scope audited: `mermaid-renderer` / `flow` ordinary Unicode and quoted labels use the same node sizing; `direction` uses that sizing for all four orientations and viewport dimensions; `branches` uses it for sibling placement and converging edges. `api`, `errors`, and `isolation` use separate render calls with local layout state; measurement adds no per-render state, and malformed input still rejects asynchronously. `notes` and `sequence` have separate layout code and were not changed. The retained checks cover representative behavior in these entries; this is not an exhaustive proof of every input.

Executed evidence:

- Ran every command in `repair-checks/manifest.json` through Node's `spawnSync`, preserving each command array: `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("child_process"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8",timeout:35000}); console.log(c.file, r.status, (r.stdout||"").trim(), (r.stderr||"").trim());}'`. All 15 checks, 0000 through 0014, exited 0 and reported pass.
- Created four temporary variants of check 0000 with 80 repeated CJK characters per sibling and directions TB, BT, LR and RL, then ran `/Users/kyle/.nvm/versions/node/v26.13.0/bin/node /tmp/mermaid-sibling-$dir.mjs "$PWD/artifact"` for each direction. All four reported pass for clipping and character overlap.

Limitations: browser canvas measurement assumes the SVG is rendered with the specified Arial/sans-serif font at 14px, as set by the SVG itself. Checks were run in the supplied Chromium environment; other fonts and browser environments were not independently tested.
