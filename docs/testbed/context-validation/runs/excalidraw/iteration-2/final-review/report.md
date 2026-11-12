# Excalidraw iteration 2 final review

The frozen candidate passes all 28 v2 browser cases across the seven scoped entries. The pinned Excalidraw 0.18.0 baseline also passes all 28. The four independent gates establish that ordinary typing starts immediately after a Text click, imported rotated handles resize at the visible corner, dragging a flat line endpoint adds visible extent, and rotated artwork fits within the downloaded SVG. The earlier three registered text and SVG failures also pass. The frozen payload and bundle match their manifests. [V2 coverage](../../../../suites-v2/excalidraw/coverage.md) · [Frozen results](../check/attempt-0/results.json) · [Identity](identity.json)

| Supplemental case | Protected entry | Observed on both builds |
| --- | --- | --- |
| `final-exc-reverse-vertical-resize` | [selection](../bundle/goals.json#L125) | A reverse-directed vertical line accepts a diagonal drag of its upper endpoint. The opposite anchor and ID survive, and exported points retain the correct direction and nonzero width. |
| `final-exc-export-selected-mixed-scene` | [scene and svg](../bundle/goals.json#L128) | An imported rectangle and ellipse have different stroke colors. A border click changes the visible selection artwork. Save includes both elements in order and the standalone SVG includes both strokes and their combined bounds. |

The pinned original's export defaults to **Only selected** when artwork is selected. The baseline adapter clears this public checkbox to request the full drawing. The candidate directly exports the full drawing as specified. Both targets use the public menu, file chooser, downloads, and real browser gestures. The probe locates the imported shape from rendered pixels to account for viewport offsets. [Probe source](probes.mjs) · [Candidate results](candidate-observations.json) · [Pinned results](original-observations.json)

No additional mandatory gap was reproduced. Source inspection found a static HTML, CSS and JavaScript application with local assets and no build, service, or editor dependency at runtime. This review samples the stated workflows and geometry. Pixel fidelity, excluded upstream tools and mobile are outside this review. No pinned qualitative judge ran.

## Reproduce

From this directory, with bundled Playwright Chromium and loopback HTTP:

```sh
node probes.mjs ../frozen
node probes.mjs /tmp/agrestic-excalidraw-original/dist --original
```
