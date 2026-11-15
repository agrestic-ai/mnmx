# Mermaid reconstruction contract

Build a standalone browser artifact with root `index.html`. Evaluation serves this directory over localhost HTTP, opens it in Chromium, calls `mermaid.initialize({startOnLoad:false,securityLevel:"strict",htmlLabels:false})`, then awaits `mermaid.render(id,source)` and mounts its returned `svg` in the page. Expose that API on `window`. Include every required local asset. Implement the behavior in goals.json; no build step or dependency installation is performed by the evaluator. General-purpose libraries may be bundled, but importing, copying, wrapping or downloading Mermaid itself is forbidden.

The scope is a small but compositional flowchart and sequence renderer, not all Mermaid. Render actual geometry and text; exact source layout, classes, colors, paths and font metrics are unconstrained. Configuration beyond the stated initialization is not required. Browser state and test fixtures belong outside this source directory.
