# rosetta: evaluator evidence map

Pinned repository: https://github.com/lukeed/rosetta
Revision: 0c6d10f2785a59c963ee8557c817b6c5b6c27fed. Snapshot is git archive of that exact shallow-cloned HEAD; no worktree changes or node_modules. README/API, package.json, src/index.js and test/*.js were inspected. No upstream test runner was executed; the executed evidence is the independent suite below.

Explicit intent: readme.md API/usage sections. Observed implementation: src/index.js. Upstream tests corroborate examples and edge cases, but are not loaded by probes. Requirements are a deliberate practical core scope, not an implementation clone.

- rosetta-state: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases rosetta-C01, rosetta-C08, rosetta-C09, rosetta-C10.
- rosetta-translate: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases rosetta-C02, rosetta-C03, rosetta-C04, rosetta-C05, rosetta-C06, rosetta-C07, rosetta-C11.

Assumptions/conflicts: Scope exclusions in the bundle are deliberate omissions, not evidence of implemented support. Undocumented behavior outside those contracts remains unspecified.

Adapter: original-adapter.mjs loads unmodified original src/index.js as an ESM data URI to bypass historical packaging/build requirements. For rosetta only, imports are rebound to pinned original dependency sources; this is linkage glue, not a replacement implementation. The independent probes import root index.js for reconstructed candidates.
