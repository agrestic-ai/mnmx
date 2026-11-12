# templite: evaluator evidence map

Pinned repository: https://github.com/lukeed/templite
Revision: b402daee7f92a2795d8c10af775ed1853b217db4. Snapshot is git archive of that exact shallow-cloned HEAD; no worktree changes or node_modules. README/API, package.json, src/index.js and test/*.js were inspected. No upstream test runner was executed; the executed evidence is the independent suite below.

Explicit intent: readme.md API/usage sections. Observed implementation: src/index.js. Upstream tests corroborate examples and edge cases, but are not loaded by probes. Requirements are a deliberate practical core scope, not an implementation clone.

- templite-render: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases templite-C01, templite-C02, templite-C03, templite-C04, templite-C05, templite-C06, templite-C07, templite-C08, templite-C09, templite-C10.

Assumptions/conflicts: Scope exclusions in the bundle are deliberate omissions, not evidence of implemented support. Undocumented behavior outside those contracts remains unspecified.

Adapter: original-adapter.mjs loads unmodified original src/index.js as an ESM data URI to bypass historical packaging/build requirements. No application behavior is rewritten. The independent probes import root index.js for reconstructed candidates.
