# mri: evaluator evidence map

Pinned repository: https://github.com/lukeed/mri
Revision: 62b9ce4f25e1f7b476c99858c20882d86c010085. Snapshot is git archive of that exact shallow-cloned HEAD; no worktree changes or node_modules. README/API, package.json, src/index.js and test/*.js were inspected. No upstream test runner was executed; the executed evidence is the independent suite below.

Explicit intent: readme.md API/usage sections. Observed implementation: src/index.js. Upstream tests corroborate examples and edge cases, but are not loaded by probes. Requirements are a deliberate practical core scope, not an implementation clone.

- mri-parse: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases mri-C01, mri-C02, mri-C03, mri-C04, mri-C05, mri-C06.
- mri-options: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases mri-C07, mri-C08, mri-C09, mri-C10, mri-C11.

Assumptions/conflicts: Scope exclusions in the bundle are deliberate omissions, not evidence of implemented support. Undocumented behavior outside those contracts remains unspecified.

Adapter: original-adapter.mjs loads unmodified original src/index.js as an ESM data URI to bypass historical packaging/build requirements. No application behavior is rewritten. The independent probes import root index.js for reconstructed candidates.
