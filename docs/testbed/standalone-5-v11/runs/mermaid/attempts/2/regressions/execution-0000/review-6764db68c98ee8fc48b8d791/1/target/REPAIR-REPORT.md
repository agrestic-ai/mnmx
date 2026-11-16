# Repair report

## Failure class and scope

`mermaid-renderer / notes`: note boxes estimated text width at 8 pixels per character, while wide glyphs in the actual 15px Arial font can exceed that estimate. A right-side note could therefore extend past the viewport even though its box was clamped inside it. Note widths now reserve 15 pixels per Unicode code point in each wrapped line, plus padding, before placement and clamping. This addresses wide glyphs generally rather than the reported string alone.

Related behaviors audited: `mermaid-renderer / notes` uses the same box calculation for right-side and over-participant notes; loop labels use separate centered placement and wrapping. `mermaid-renderer / api` and `isolation` require independent asynchronous render calls, including after failure. `mermaid-renderer / direction` uses a separate flow layout. No parsing or state handling was changed.

## Executed evidence

- Executed every command in `repair-checks/manifest.json` using `node -e` with `child_process.spawnSync`, preserving each command array. Checks 0000 through 0010 all exited 0 and reported `pass`, including the previously failing wide-glyph note, loop, flow, direction, error and isolation-related retained cases.
- `PLAYWRIGHT_BROWSERS_PATH=/tmp/agrestic-deep-browsers node /tmp/mermaid-repair-sibling.cjs` passed browser viewport measurements for right-side and over-participant notes containing 80 unbroken wide characters and mixed wide-glyph words, and confirmed a successful independent render after rejection of an unknown diagram.

## Limitations

The width allowance is a conservative estimate for the renderer's specified 15px Arial/sans-serif font; it is not a measurement of every possible Unicode glyph or fallback font. The executed browser tests cover the stated examples, not every possible label or browser environment.
