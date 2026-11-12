# Builder report

Serve this directory over HTTP with any static server, such as `python3 -m http.server 8000`, and open its root. The application uses local HTML, CSS, JavaScript, inline control icons, and browser-provided fonts. It has no build step or runtime dependencies.

## Implementation

The editor renders native SVG artwork and selection controls. Drag gestures and rotation are evaluated in scene coordinates, and the viewport transform handles pan and zoom independently. Corner resize keeps the opposite corner fixed in scene space, while line and arrow endpoint resize updates the directed point array. Standalone SVG export computes padded bounds for the transformed artwork and strokes, including arrowheads.

A focused textarea handles editing, multiline entry, and Unicode composition. Committed edits become scene snapshots for undo and redo. Open and download use browser file input and Blob downloads. Scene files preserve array order, live element identities, supported geometry and styles, and background color. The import path ignores unsupported element types and deletion tombstones. Invalid scene data leaves the current scene in place and shows an error.

## Assumptions and limitations

- Scene positions use CSS pixels at 100% zoom. Opening a scene resets the viewport to 100% with no pan. Zoom is centered on the viewport.
- Imported angles use radians. Supported rotated shapes can be moved and resized at their existing angle. Text uses approximate system-font equivalents for Excalidraw font families and SVG strokes use clean outlines.
- The full scene is saved and exported even while a single element is selected. History is in memory for the current page session. File persistence is explicit.
- Basic stroke, background, width, stroke style, and opacity controls are available. The README's exclusions apply, including advanced fill patterns, bindings, and other unsupported element types.
- The bundle does not specify how far to zoom per click, where to offset a duplicate, or what to do with an empty text field. The editor uses 10 percentage-point zoom increments, offsets duplicate elements by 20 scene pixels on each axis, and omits empty text.

## Validation

Eight Playwright Chromium scenarios passed using fresh browser contexts and disabled native file picker APIs. They exercised shape creation and reverse drags, directed line and arrow export, focused multiline Unicode text and identity-preserving editing, selection and history, viewport changes without geometry changes, import replacement and retained rotation, rotated corner and linear endpoint resizing, standalone SVG output and bounds, a fresh-context save/load round trip, the supplied example scene, and invalid JSON handling. A Chromium screenshot was checked for the canvas, control layout, selected-shape panel, and visible artwork.

Run the independent tests with an available Playwright and Chromium installation.

```sh
node tests/browser.mjs
```

Optional test environment variables are `PLAYWRIGHT_MODULE` for an alternate Playwright entry point, `PLAYWRIGHT_BROWSERS_PATH` for Chromium binaries, and `SAMPLE_SCENE` to run the additional scenario with the supplied `example.excalidraw`. The reconstruction was validated in Chromium.
