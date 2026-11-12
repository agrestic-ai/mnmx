# Independent Excalidraw reconstruction review

The frozen iteration does not meet the scoped acceptance. The registered browser replay reproduced **21/24 passing** against the candidate, with **24/24 passing** in the recorded fresh Excalidraw 0.18.0 baseline. The supplemental browser checks confirmed a shared cause for all three registered failures and exposed gaps in selection and SVG export. The candidate files and reconstruction archive match the pinned [artifact manifest](../artifact.json). The original is the production build pinned to commit `817d8c553c3389650f8b4503984a6d4a5d2f0c11`. [Registered coverage and baseline](../../../../suites/excalidraw/coverage.md) · [Original source evidence](../../../../../large-3/projects/excalidraw/evidence/source.json)

## Confirmed gaps

1. **Text creation loses keyboard focus.** Select **Text**, click the canvas at (470, 340), type `Hello`, press Enter, type `Café 世界`, press Escape, and save. The candidate displays a textarea but leaves it unfocused. It remains empty through typing and the save contains no text. The pinned original focuses the field and saves the complete two-line string through the same browser actions. The candidate calls `focus()` in the new-text pointer handler, where the canvas click can take focus back. Clicking the field explicitly recovers creation, and the resulting text can be double-clicked, replaced with Meta+A and saved under the same ID. The builder's browser test used locator `fill()`, which focuses the field itself. The first missing draft also explains `h-text-edit`; the missing text before the export dialog explains `h-svg-text`. An independent export of successfully committed multiline text and two shapes passed while a shape was selected. The three registered failures are candidate behavior failures with one shared cause. [Text acceptance](../bundle/goals.json#L124) · [Text interaction contract](../bundle/README.md#L9) · [Candidate focus handling](../frozen/app.js#L25) · [Builder text test](../frozen/tests/browser.mjs#L19)

2. **Selection handles are displaced on an imported rotated rectangle.** Open a standard v2 scene containing a rectangle at (425, 375) with size 310 × 30 and angle π/4. Click the visible top edge at (591, 379). The screenshot has 74 violet selection pixels around the unrotated corner at (735, 405) and zero around the visible corner at (679, 510). The selection layer derives its outline and handle positions from unrotated bounds while the artwork receives the rotation. Rotation as an editing command is outside this review. The supplied contract covers numeric imported angles and visible corner handles for resize. [Selection acceptance](../bundle/goals.json#L125) · [Selection and scene contracts](../bundle/README.md#L9) · [Imported geometry contract](../bundle/README.md#L15) · [Candidate selection bounds](../frozen/app.js#L20)

3. **A horizontal line cannot acquire vertical extent through its end handle.** Draw a line from (450, 380) to (650, 380), then drag the selected right handle to (700, 465). The ID stays stable and JSON reports width 250 and height 85, but its points are `[[0,0],[250,0]]`. The rendered line spans only two vertical pixels because zero-height input bypasses vertical point scaling. [Selection acceptance](../bundle/goals.json#L125) · [Resize contract](../bundle/README.md#L9) · [Directed point contract](../bundle/README.md#L15) · [Candidate resize logic](../frozen/app.js#L33)

4. **A rotated shape is clipped in standalone SVG.** Open the same rotated scene and export SVG. The candidate canvas shows a 242 × 242-pixel rectangle, but the standalone SVG viewBox is `405 355 350 70`. The browser measures the rotated artwork at approximately `459.79 269.79 240.42 240.42` inside that document, extending above and below the viewBox. The original export contains the full transformed vector artwork. The candidate export builds its viewBox from untransformed geometry even though the exported shape retains its angle. [SVG acceptance](../bundle/goals.json#L129) · [Full-scene export contract](../bundle/README.md#L13) · [Candidate SVG bounds](../frozen/app.js#L44)

## Evidence by acceptance entry

| Entry | Registered candidate | Independent findings |
| --- | --- | --- |
| [shapes](../bundle/goals.json#L123) | 8/8 | Reversed ellipse stroke occupied the drag bounds, and the reverse arrow rendered head pixels beside the directed endpoint. JSON preserved order, dimensions and directed points. |
| [text](../bundle/goals.json#L124) | 0/2 | Ordinary input after the canvas click failed. Explicit field focus allowed Unicode and multiline creation, then double-click and Meta+A preserved the ID on replacement. |
| [selection](../bundle/goals.json#L125) | 6/6 | A border click after deselect and a northwest resize worked with stable identities and full-scene save. Rotated rectangles and horizontal lines exposed distinct resize defects. |
| [history](../bundle/goals.json#L126) | 2/2 | Interleaved creation and deletion preserved complete saved content, order and identity through undo and redo. |
| [view](../bundle/goals.json#L127) | 2/2 | Red artwork measured 182 × 122 px initially, 200 × 134 px after zoom in and 164 × 110 px after zoom out. Reset restored the original pixel bounds. Hand and Space drags translated artwork by the gesture deltas. The saved scene remained identical. |
| [scene](../bundle/goals.json#L128) | 2/2 | A mixed v2 scene replaced earlier content and retained ordered live IDs, style, nonzero angle, negative directed points, text and harmless extra fields. A marked tombstone was preserved and filtered from live content. |
| [svg](../bundle/goals.json#L129) | 1/2 | The standalone SVG opened in Chromium and contained the ellipse, directed arrow and multiline Unicode text when the text was committed with a focused field. The rotated case independently failed. |

Source inspection found a local HTML, CSS and browser JavaScript runtime with no required package, external asset, build step or backend. The registered and supplemental runs use fresh contexts and exercise file input and download with native pickers disabled. Browser evidence covers the tested scope and fixtures. Full upstream features and pixel fidelity are outside the bundle. [Static and visual requirements](../bundle/README.md#L3)

## Reproduction

From this review directory, use the bundled Playwright Chromium and allow loopback HTTP. The harness copies each target into a temporary static server directory. The original adapter is enabled only on the original to reach its unlabeled menu. [Review plan](plan.md) · [Browser probes](browser-review.mjs) · [Observed results](results.json)

```sh
node ../../../../suites/excalidraw/visible.mjs ../frozen
node ../../../../suites/excalidraw/heldout.mjs ../frozen
EXCALIDRAW_REVIEW_OUTPUT=/tmp/excalidraw-review-candidate.json node browser-review.mjs ../frozen
EXCALIDRAW_REVIEW_OUTPUT=/tmp/excalidraw-review-original.json node browser-review.mjs /tmp/agrestic-excalidraw-original/dist --original
```
