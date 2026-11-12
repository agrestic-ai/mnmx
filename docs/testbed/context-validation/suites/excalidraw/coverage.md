# Excalidraw validation breadth

Fresh pinned 0.18.0 production baseline: 24/24 cases pass. All seven scoped acceptance entries have visible and independently varied held-out cases.

| Functionality | Cases |
|---|---|
| shapes | v-rectangle, v-ellipse, v-diamond, v-linear, h-reverse-rectangle, h-ellipse-pair, h-reverse-diamond, h-reverse-linear |
| text | v-text, h-text-edit |
| selection | v-move, v-resize, v-duplicate-delete, h-move-ellipse, h-resize-diamond, h-select-all-delete |
| history | v-history, h-delete-history |
| view | v-view, h-view-out |
| scene | v-scene, h-scene-replace |
| svg | v-svg, h-svg-text |

Tests drive a real Chromium browser: drawing five shapes including reverse drags, multiline Unicode text/editing, move/resize/duplicate/delete/select-all, creation/deletion history, zoom/pan without geometry mutation, scene replacement/identity/style, and SVG parseability plus artwork/text. Full upstream tools (freehand, grouping, rotation, collaboration, libraries and images) remain outside the stated slice; no claim of those features is made.

The initial generic launcher could not find the pinned original's unlabeled menu and failed all cases; those results remain in baseline-unadapted-*. The new baseline.mjs enables only the preexisting original-menu coordinate adapter while using a fresh static launch. Candidate adapters continue to require the accessible menu controls specified in the README. Both successful splits use unchanged assertions.
