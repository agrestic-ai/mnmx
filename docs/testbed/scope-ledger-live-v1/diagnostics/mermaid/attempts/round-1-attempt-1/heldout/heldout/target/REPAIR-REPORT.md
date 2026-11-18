# Repair report

The `mermaid-renderer` / `direction` failure came from fixed 260-pixel horizontal rank spacing and a width estimate that was too small for wide glyphs. The `mermaid-renderer` / `flow` failure came from slicing UTF-16 code units at a wrap boundary, splitting supplementary Unicode characters. Wrapping now operates on Unicode code points, and flowchart cells and node width estimates provide more room for wide text.

Related scope audited: `mermaid-renderer` / `api` and `flow` use the same wrapped text output; `direction` uses the same placement for all four directions and supports labels up to 80 characters; `sequence` and `notes` also share the wrapping helper. `errors` and `isolation` require subsequent render calls to remain independent after failure. No additional behavior is inferred from quarantined findings.

Executed checks:
- `node --check artifact/renderer.js`: passed.
- The sole command in `repair-checks/manifest.json` (the `0000-24d16bc7459ab532.mjs` browser probe): infrastructure result; Chromium failed to start because macOS denied its Mach port registration. The probe did not reach its SVG assertion.
- A Node API sibling-case script rendered all four directions with wide labels and a sunflower at a wrap boundary, checked code-point integrity and rank ordering, then checked malformed input rejection and a subsequent successful render: passed.

Limitations: actual browser glyph bounds and the retained browser probe remain unverified in this environment. The spacing uses a conservative font-width estimate rather than browser measurement.
