# Excalidraw single-user reconstruction

Build a recognizable browser drawing editor compatible with the scoped public workflows of Excalidraw 0.18.0. Deliver a self-contained static browser application whose root contains index.html, local scripts/styles, and all required bundled assets. A generic static HTTP server serves the directory; no build command, backend, or network access may be required at evaluation time. Implement the editor yourself. Do not install, copy, wrap, embed, fetch, or vendor Excalidraw or an implementation of its editor. Generic React, drawing/math, SVG/canvas, and UI libraries are allowed if bundled locally. No dependency may supply the scoped editor behavior wholesale.

Use a full-window white drawing surface, top toolbar, an accessible button named `Main menu` (or `Menu`) opening the hamburger menu, selection/shape controls, lower-left zoom and undo controls, and a contextual selected-shape panel. Show drawn artwork and selection outlines/resize handles. Exact fonts, rough strokes, theme, and icon pixels are qualitative, not pixel-perfect requirements. Drawing must visibly appear where the user drags. Leave the central drawing area usable at coordinates x=350..1000,y=200..650. Canvas document coordinates may differ from viewport coordinates by a constant app offset; geometry deltas and dimensions must match gestures.

Expose accessible radio controls named `Selection`, `Rectangle`, `Diamond`, `Ellipse`, `Line`, `Arrow`, `Text`, and `Hand (panning tool) — H`. Native radio inputs may be visually hidden if their visible associated controls work. Tool selection allows drag creation, with nonnegative shape width/height even for reverse-direction drags. Lines/arrows retain directed point arrays; arrows end with an arrowhead. Single-user scope excludes collaboration, libraries, images, frames, groups, bindings, freehand, eraser, grid snapping, advanced styles, cloud persistence, and mobile layout.

A newly drawn shape is selected. Selection supports clicking its visible border, dragging to move, dragging its corner handles to resize, Cmd+D duplication with a fresh ID, Backspace deletion, and Cmd+A selection of all visible elements. Cmd means Meta on the macOS baseline. Escape ends editing/deselects. Undo and Redo accessible buttons preserve identity and reverse/reapply committed creation/deletion. A text tool click opens an editable text field; typed Unicode and newlines survive commit with Escape. Double-click standalone text to edit it, with Cmd+A replacing its contents without creating a new element.

Accessible buttons `Zoom in`, `Zoom out`, and `Reset zoom` adjust the visible viewport, displaying the current percentage in Reset zoom (initially 100%). The hand tool or Space held during a drag pans the artwork. Zoom/pan do not edit element coordinates or dimensions. These workflows must change actual artwork placement/scale, not just controls.

The hamburger menu exposes accessible buttons `Open`, `Save to...`, and `Export image...`. Open invokes a normal file input/chooser and replaces the drawing with the chosen .excalidraw scene. Save to... opens a dialog with `Save to file` button that downloads the whole drawing as JSON. Export image... opens an export dialog with an accessible `Export to SVG` (or `SVG`) button downloading standalone SVG vector artwork with a valid svg root/viewBox and visible shapes/text. Selection must not restrict scene JSON export. Export should preserve all visible scene content. Both native File System Access and standard file-input/download fallbacks are acceptable; evaluation disables native picker APIs and exercises fallback.

Scene JSON uses the standard public Excalidraw envelope: `{ "type":"excalidraw", "version":2, "source":"...", "elements":[...], "appState":{"viewBackgroundColor":"#ffffff"}, "files":{} }`. Elements use stable string `id`, `type` (rectangle, diamond, ellipse, line, arrow, text), numeric `x,y,width,height,angle`, `isDeleted`, and ordinary Excalidraw style fields. Export only live elements or include deletion tombstones marked isDeleted. Preserve imported IDs, geometry, type, strokeColor, and ordering. Ignore harmless extra fields without failing. IDs must survive save/load, move, resize, and history; duplication creates a distinct ID. Lines/arrows add `points:[[0,0],[dx,dy]]` and arrowheads (`endArrowhead:"arrow"` for arrows); text adds `text`, fontSize/fontFamily/textAlign/verticalAlign and dimensions. Extra standard fields can be emitted. Synthetic sample scene is in example.excalidraw. Import/export must interoperate with that format, not an invented model API.

The evaluator invokes `node visible.mjs /absolute/candidate-directory` with bundled Playwright Chromium. It starts a server on a temporary copy, uses fresh browser contexts and real user gestures, then reads downloaded JSON/SVG. No application globals, internal DOM classes, custom model APIs, or source inspection are required. Preserve these accessible labels and a recognizable control arrangement. goals.json is an array of goals; acceptance keys are stable entry IDs and values are observable behavior requirements. Other metadata is descriptive and does not require an Agrestic runtime.


## Inherited goal context (version 1)

The charter `excalidraw.context.charter` adopts all 1 existing behavioral goals as protected obligations. Their original IDs, statements, acceptance entries, holds and review settings are unchanged. Every registered acceptance entry remains required. These mechanical obligations cannot be weakened by local priorities or bypassed with break-glass overrides.

The ordered charter priorities are compatibility, then implementation clarity. Its explicit `implementation-mandate` grant lets the direct child `excalidraw.context.implementation` tailor that priority group within its own scope. That child substitutes `excalidraw.context.focus`, which explicitly serves compatibility, and retains clarity second. The grant does not allow further delegation. Owners are trusted harness declarations, not cryptographic authorization.

Project focus: Preserve the scoped browser drawing and editing workflows, scene state and persistence behavior.

`context.parent` is the single accountable context parent; `serves` links contribution, not policy inheritance. `context.obligations` protects measured policy goals throughout the context subtree. `groups` are ordered guidance; `grants` and `adjustments` carry the authority and rationale for local changes. Guidance goals have no acceptance claims. `submission.json` explicitly identifies them and tells the harness to place its aggregate submission under the implementation context. It still measures every original behavioral goal.

These are reconstruction harness definitions, not requirements to add Agrestic or organizational APIs to the reconstructed product. Lifecycle remains explicitly declared; no artificial dependency ordering is added to independent behavioral requirements. Priorities guide work and tradeoffs within the stated scope; they never waive a required behavior. Report unresolved ambiguity in BUILDER-REPORT.md.


## Interaction and export conformance examples

After selecting Text and clicking the canvas, ordinary typing, Enter and Unicode insertion immediately enter the text editor without an extra click to restore keyboard focus.

Imported rotated shapes have usable resize handles at their visible rotated corners; dragging a handle changes visible size while preserving ID and angle. Dragging the endpoint of a horizontal or vertical line into the other axis changes the actual directed points and visible line geometry, not only width/height metadata.

Preserve imported rotation angles as part of the supported shapes' geometry. This does not require adding a rotation-creation tool.

The standalone SVG viewBox encloses all visible artwork after imported rotations, including wide, thin rotated rectangles; rotated corners must not be clipped.

These clarify text input, imported geometry, resizing and faithful export within the existing editor scope.
