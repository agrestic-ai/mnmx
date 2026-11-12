# regexparam: evaluator evidence map

Pinned repository: https://github.com/lukeed/regexparam
Revision: d05da2631beb7c5620774dae207cb09c7cbf24cc. Snapshot is git archive of that exact shallow-cloned HEAD; no worktree changes or node_modules. README/API, package.json, src/index.js and test/*.js were inspected. No upstream test runner was executed; the executed evidence is the independent suite below.

Explicit intent: readme.md API/usage sections. Observed implementation: src/index.js. Upstream tests corroborate examples and edge cases, but are not loaded by probes. Requirements are a deliberate practical core scope, not an implementation clone.

- regexparam-parse: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases regexparam-C01, regexparam-C02, regexparam-C03, regexparam-C04, regexparam-C05, regexparam-C06, regexparam-C07, regexparam-C08.
- regexparam-inject: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases regexparam-C09, regexparam-C10, regexparam-C11.

Assumptions/conflicts: Scope exclusions in the bundle are deliberate omissions, not evidence of implemented support. Undocumented behavior outside those contracts remains unspecified.

Adapter: original-adapter.mjs loads unmodified original src/index.js as an ESM data URI to bypass historical packaging/build requirements. No application behavior is rewritten. The independent probes import root index.js for reconstructed candidates.
