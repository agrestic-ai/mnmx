# Mermaid reconstruction cohort

Original: Mermaid **11.12.0**, release tag `mermaid@11.12.0`, commit `0116b272b4b558f60ec292fb994148956287eaa1`. `evidence/original.json` records the npm archive URL, package metadata and archive SHA-256/SHA-512. `original-package.tgz` and upstream MIT license are preserved. `integrity-verification.json` records successful comparison to npm's published SHA-512 integrity and byte-for-byte verification that the evaluator adapter's `mermaid.min.js` is the archive's `package/dist/mermaid.min.js`.

The original adapter is a minimal HTML loader for this real pinned distribution, not a substitute renderer. It is outside the source-free builder goals. Goals cover a bounded compositional subset of flowcharts and sequence diagrams: directed labelled edges, rectangular/diamond nodes, directional chains, branching/subgraphs, participant messages/self-messages, notes/loops, invalid syntax, safe text and render isolation. Other diagram kinds, advanced Mermaid configuration, precise layout fidelity, and full upstream suite compatibility are out of scope.

## Run original checks

From the Agrestic repository:

```sh
node docs/testbed/standalone-5/projects/mermaid/checks/visible.mjs docs/testbed/standalone-5/projects/mermaid/original-adapter
node docs/testbed/standalone-5/projects/mermaid/checks/heldout.mjs docs/testbed/standalone-5/projects/mermaid/original-adapter
```

Node starts a temporary local static server and Playwright opens each diagram in a fresh Chromium page. The runner loads the host Playwright installation by default; override `PLAYWRIGHT_MODULE` with the module's absolute path on another host. `PLAYWRIGHT_BROWSERS_PATH` defaults to `/tmp/agrestic-deep-browsers` and can be overridden for an installed matching Chromium runtime. Local binding/browser execution must be permitted. No package network access or candidate installation occurs during checks; the candidate must contain ready-to-serve `index.html` and all assets.

Final original baselines: **16/16 visible and 16/16 held-out pass**. Both splits cover all eight goal acceptance entries. Held-out cases vary actor names, directions, graph topology/node counts, subgraph depth, message contents, and a two-message loop with dashed reply/source ordering. The evaluator checks real rendered SVG dimensions, complete visible labels and geometry, arrowheads, diamond/dashed elements, error rejection and isolation. It deliberately does not compare exact SVG markup, pixels, classes or styling. Geometry assertions are partial: for example, finite cases do not prove every arrow connects the intended endpoints or every arbitrary layout is readable.

Initial baseline files remain unchanged as `evidence/baseline-visible.initial.json` and `baseline-heldout.initial.json` (14/16 each). Two evaluator assumptions caused those failures: Mermaid decorates loop condition labels as `[Retry]`, and ordinary multiword labels are split among nested `<tspan>` nodes. The fixed evaluator matches complete text containers, preserving exact full-label matching and nonzero visible bounds. Fixture-specific alternatives accept the original's bracket decoration and its literal `&lt;` representation of angle text; implementations displaying the ordinary `<` character also pass. It does not accept arbitrary substrings or merely search invisible SVG source. These corrections did not require changes to the goals.

`evidence/freeze.json` records hashes of all finalized goals and check files. `evidence/review-reference.json` supplies original public browser API instructions for independent reviewers without exposing held-out data. A missing or invalid candidate page/API produces behavioral failures; missing browser/runtime or inability to bind localhost is infrastructure, so the harness can resume after environment repair.
