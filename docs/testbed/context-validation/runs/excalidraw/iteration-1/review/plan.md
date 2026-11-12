# Independent review plan

This plan was recorded from the bundle and registered suite before opening the frozen candidate, builder report, or result details. The seven behavioral entries in [goals.json](../bundle/goals.json#L122) remain required under the inherited charter. The [README](../bundle/README.md) defines their workflow boundaries and delivery requirements.

| Entry | Registered evidence | Independent check |
| --- | --- | --- |
| shapes | Forward creation for all tools, reverse creation for rectangles, diamonds and linear tools, two-ellipse creation order | Measure rendered drag endpoints and normalized geometry, directed line points and visible arrowheads. Include reverse ellipse and mixed shape order. |
| text | Unicode and multiline creation through Chromium input, double-click replacement using Meta+A | Repeat through a visible editor, verify focus and field contents, then confirm a visible edit and stable identity in downloads. Exercise keyboard-generated newlines and plain Unicode input. Compare differing entry paths with the original to distinguish a UI failure from an automation-only one. |
| selection | Border move, bottom-right resize, duplication, deletion and select-all deletion | Check a different corner, click-after-deselect, duplicate identity, and scene-wide save while an element is selected. |
| history | Single creation and deletion undo/redo plus undo of multi-element deletion | Verify content, order and identity over interleaved creation/deletion history rather than just element counts. |
| view | Zoom label updates, screenshot changes after hand/Space drags, and partial geometry invariance | Measure shape pixels before and after zoom, reset and both pan inputs. Compare complete geometry from downloaded scenes. |
| scene | Single-element fixture load and replacement, basic IDs, type, dimensions and stroke color | Round-trip a mixed v2 fixture with multiple IDs, a nonzero angle, directional points, styling, extra fields and a tombstone. Check replacement, rendered geometry and field preservation. |
| svg | Markup substrings after deselecting, basic shape and text | Parse the standalone download, render it separately, inspect viewBox bounds and vector content for multiline Unicode and linear artwork. Export with a selection still active to check scene breadth. |

Use a fresh static launch with Chromium at 1200×900 and file pickers disabled. Judge interaction and output through accessible controls, screenshots, file chooser and downloads. Use the original menu adapter only for pinned-original comparisons. Inspect candidate source afterward to explain reproduced failures and check for remote/runtime dependencies. Report every confirmed contract failure with its acceptance entry, observed result, and reproduction, and identify any intended-scope checks that remain unverified.
