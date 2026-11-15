# Mermaid v2 corrected-goal cohort

Same pinned upstream **11.12.0**, commit `0116b272b4b558f60ec292fb994148956287eaa1`. `original-adapter/mermaid.min.js` is the same verified npm-distribution byte content from v1. Source archive, MIT license and integrity proof remain under `../../../standalone-5/projects/mermaid`. The builder bundle contains no original implementation.

Both final original baselines pass **22/22**. Case12 is revised to `-v2`: it now accepts a visible loop label combined with a loop prefix or bracket decoration, without imposing a distinct SVG text element. Full-label comparisons normalize typographic whitespace to support wrapped SVG tspans. These corrections address evaluator assumptions rather than lowering functional goals. Other old case IDs retain their semantic assertions.

New cases17–22 exercise long labels inside the viewport with directional nonoverlap; numeric node IDs and ordinary apostrophes; quoted arrow-like label text; malformed delimiters; long right/over notes; and cross-kind render isolation. Held-out cases use different directions, topology, message order and note placement. Goals explicitly bound ordinary labels to80 characters and still allow arbitrary algorithms, geometry, wrapping, fonts and colors. See goal-refinements.md/diff and evidence/case-revisions.json.

Reproduce baseline from the repo root:

```sh
node docs/testbed/standalone-5-v2/projects/mermaid/checks/visible.mjs docs/testbed/standalone-5-v2/projects/mermaid/original-adapter
node docs/testbed/standalone-5-v2/projects/mermaid/checks/heldout.mjs docs/testbed/standalone-5-v2/projects/mermaid/original-adapter
```

Expected original outcome:22 pass per command. The runner serves the supplied artifact directory locally and uses Chromium via Playwright, with `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_BROWSERS_PATH` overrides available. Local socket/browser execution must be permitted. No source-directory writes or external network assets are used. Initial calibration output stays as baseline-*-01.json; final classified baseline is -02.json.
