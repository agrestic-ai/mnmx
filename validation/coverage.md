# Excalidraw v2 validation coverage

A fresh browser replay against pinned Excalidraw 0.18.0 passed **28/28** checks. The 24 registered visible and held-out cases retain their original metadata, implementation and assertions. Four independent cases cover the reproduced interaction and export defects from the first reconstruction. [Baseline results](baseline-results.json) · [Baseline provenance](baseline-provenance.json) · [Iteration 1 review](../../runs/excalidraw/iteration-1/review/report.md)

| Entry | Retained registered coverage | New independent gate |
| --- | --- | --- |
| shapes | Five tools, reverse drags and directed points, creation order | — |
| text | Unicode and multiline save, double-click replacement and identity | `i-text-natural-input` types ordinary keys, Enter and Unicode immediately after the Text tool's canvas click, then commits with Escape and checks the complete saved string. It does not call locator fill or manually focus the editor. |
| selection | Move and resize, duplicate/delete, select-all, identity | `i-rotated-corner-resize` locates a corner of a visibly rotated import, selects through its artwork and drags the adjacent handle. Both dimensions must increase while identity and angle remain stable. `i-flat-line-endpoint-resize` drags a horizontal line endpoint down and right, checking the directed vector within gesture tolerance and its visible vertical extent after deselection. |
| history | Creation and deletion undo/redo, identity | — |
| view | Zoom in/out/reset, hand and Space panning, geometry invariance | — |
| scene | Standard v2 load/replace, style and identity preservation | — |
| svg | SVG root/viewBox, vector shapes and text | `i-rotated-svg-bounds` loads the downloaded SVG by itself, checks for meaningful vector bounds and verifies the viewBox encloses the transformed artwork. |

The independent selection tests use screenshot differences to locate artwork and the nearby selection mark. They compare the before and after pixels, with no expectation about CSS hue, icon choice, implementation markup or exact selection padding. Both gates require an actual pointer drag and saved geometry. The line gate also requires visible artwork extending down from the original shaft. The SVG gate accepts different vector primitives and coordinate origins.

The first rotated-rectangle adapter dragged the exact painted corner. On the original this moved the shape because its handle sits outside the artwork. That attempt produced 3/4 passing and is retained with its screenshots and logs. The accepted adapter searches near the visible corner for a local selection mark before dragging. The iteration-1 diagnostic that counted violet pixels and the candidate-only diagnostic comparisons of exact internal output were excluded from gating. [Initial adapter result](evidence/original-initial.json) · [Initial adapter screenshots](evidence/original-initial) · [Original final screenshots](evidence/original-final) · [Frozen final screenshots](evidence/frozen-final)

The frozen iteration-1 build reproduced the three known registered failures and failed all four new gates. The natural text case checks the same focus bug through an independent keyboard sequence. The three other gates detect missing behavior that the previous suite did not cover. [Frozen independent results](evidence/frozen-independent.json) · [Frozen visible results](evidence/frozen-visible.json) · [Frozen held-out results](evidence/frozen-heldout.json)

## Replay

Run from this directory with Node, the bundled Playwright Chromium and bundled `pngjs`. The shared harness copies the input build into a temporary directory, serves it over loopback, uses fresh 1200 × 900 browser contexts and disables native file pickers. The original-only launcher adapts its unlabeled menu. Candidate commands require the accessible controls from the bundle.

```sh
node baseline.mjs /tmp/agrestic-excalidraw-original/dist visible
node baseline.mjs /tmp/agrestic-excalidraw-original/dist heldout
EXCALIDRAW_EVIDENCE_DIR=/tmp/excalidraw-original-evidence node baseline.mjs /tmp/agrestic-excalidraw-original/dist independent
node visible.mjs ../../runs/excalidraw/iteration-1/frozen
node heldout.mjs ../../runs/excalidraw/iteration-1/frozen
EXCALIDRAW_EVIDENCE_DIR=/tmp/excalidraw-frozen-evidence node independent.mjs ../../runs/excalidraw/iteration-1/frozen
```
