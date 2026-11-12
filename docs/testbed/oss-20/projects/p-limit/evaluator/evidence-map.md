# Evidence map

Explicit intent: pinned readme.md API sections and index.d.ts signatures. Observed source evidence: pinned index.js public entry points and test.js/test directory contract tests. These artifacts are retained in original-snapshot.tar.gz. Source inspection informed scope, but does not count as execution. Each independent case was derived from the stated goal and is executed by probes.mjs. No candidate implementation or original test code is imported by the probes.

- p-limit-validate / validate: readme.md API, index.js public API, upstream tests; confidence high; execution case C01.
- p-limit-arguments / arguments: readme.md API, index.js public API, upstream tests; confidence high; execution case C02.
- p-limit-bound / bound: readme.md API, index.js public API, upstream tests; confidence high; execution case C03.
- p-limit-failure / failure: readme.md API, index.js public API, upstream tests; confidence high; execution case C04.
- p-limit-counts / counts: readme.md API, index.js public API, upstream tests; confidence high; execution case C05.
- p-limit-resize / resize: readme.md API, index.js public API, upstream tests; confidence high; execution case C06.
- p-limit-map / map: readme.md API, index.js public API, upstream tests; confidence high; execution case C07.
- p-limit-clear / clear: readme.md API, index.js public API, upstream tests; confidence high; execution case C08.
- p-limit-wrapper / wrapper: readme.md API, index.js public API, upstream tests; confidence high; execution case C09.

Excluded functionality is recorded in feature-inventory.md. No baseline deviations are intentionally made normative.
