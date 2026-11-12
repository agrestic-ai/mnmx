# tinydate: evaluator evidence map

Pinned repository: https://github.com/lukeed/tinydate
Revision: a5780e69748fc0f902480ad129438cfee4c1ae3f. Snapshot is git archive of that exact shallow-cloned HEAD; no worktree changes or node_modules. README/API, package.json, src/index.js and test/*.js were inspected. No upstream test runner was executed; the executed evidence is the independent suite below.

Explicit intent: readme.md API/usage sections. Observed implementation: src/index.js. Upstream tests corroborate examples and edge cases, but are not loaded by probes. Requirements are a deliberate practical core scope, not an implementation clone.

- tinydate-format: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases tinydate-C01, tinydate-C02, tinydate-C03, tinydate-C04, tinydate-C05, tinydate-C09, tinydate-C10.
- tinydate-custom: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases tinydate-C06, tinydate-C07, tinydate-C08.

Assumptions/conflicts: Scope exclusions in the bundle are deliberate omissions, not evidence of implemented support. Undocumented behavior outside those contracts remains unspecified.

Adapter: original-adapter.mjs loads unmodified original src/index.js as an ESM data URI to bypass historical packaging/build requirements. No application behavior is rewritten. The independent probes import root index.js for reconstructed candidates.
