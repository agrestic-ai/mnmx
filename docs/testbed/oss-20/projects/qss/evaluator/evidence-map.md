# qss: evaluator evidence map

Pinned repository: https://github.com/lukeed/qss
Revision: 4d3699a0711c1879e89cd86433b1badaea5db1da. Snapshot is git archive of that exact shallow-cloned HEAD; no worktree changes or node_modules. README/API, package.json, src/index.js and test/*.js were inspected. No upstream test runner was executed; the executed evidence is the independent suite below.

Explicit intent: readme.md API/usage sections. Observed implementation: src/index.js. Upstream tests corroborate examples and edge cases, but are not loaded by probes. Requirements are a deliberate practical core scope, not an implementation clone.

- qss-encode: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases qss-C01, qss-C02, qss-C03, qss-C04, qss-C05.
- qss-decode: readme.md API and usage; src/index.js; test/ directory. Confidence high for included entries. Cases qss-C06, qss-C07, qss-C08, qss-C09, qss-C10.

Assumptions/conflicts: The README claims decoded keys, but source retains encoded key text. This ambiguity is excluded rather than adopting the defect. Empty-segment early termination, raw = splitting and prototype-key behavior are also excluded.

Adapter: original-adapter.mjs loads unmodified original src/index.js as an ESM data URI to bypass historical packaging/build requirements. No application behavior is rewritten. The independent probes import root index.js for reconstructed candidates.
