# obj-str: evaluator evidence map

Pinned repository: https://github.com/lukeed/obj-str
Revision: 0b3e06087f5807eea4fbeef5d39332c74b860eab. Snapshot is git archive of that exact shallow-cloned HEAD; no worktree changes or node_modules. README/API, package.json, src/index.js and test/*.js were inspected. No upstream test runner was executed; the executed evidence is the independent suite below.

Explicit intent: readme.md API/usage sections. Observed implementation: src/index.js. Upstream tests corroborate examples and edge cases, but are not loaded by probes. Requirements are a deliberate practical core scope, not an implementation clone.

- obj-str-classes: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases obj-str-C01, obj-str-C02, obj-str-C03, obj-str-C04, obj-str-C05, obj-str-C06, obj-str-C07, obj-str-C08, obj-str-C09.

Assumptions/conflicts: Scope exclusions in the bundle are deliberate omissions, not evidence of implemented support. Undocumented behavior outside those contracts remains unspecified.

Adapter: original-adapter.mjs loads unmodified original src/index.js as an ESM data URI to bypass historical packaging/build requirements. No application behavior is rewritten. The independent probes import root index.js for reconstructed candidates.
