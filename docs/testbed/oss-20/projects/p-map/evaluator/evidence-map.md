# Evidence map

Explicit intent: pinned readme.md API sections and index.d.ts signatures. Observed source evidence: pinned index.js public entry points and test.js/test directory contract tests. These artifacts are retained in original-snapshot.tar.gz. Source inspection informed scope, but does not count as execution. Each independent case was derived from the stated goal and is executed by probes.mjs. No candidate implementation or original test code is imported by the probes.

- p-map-order / order: readme.md API, index.js public API, upstream tests; confidence high; execution case C01.
- p-map-empty / empty: readme.md API, index.js public API, upstream tests; confidence high; execution case C02.
- p-map-promises / promises: readme.md API, index.js public API, upstream tests; confidence high; execution case C03.
- p-map-bound / bound: readme.md API, index.js public API, upstream tests; confidence high; execution case C04.
- p-map-async-source / async-source: readme.md API, index.js public API, upstream tests; confidence high; execution case C05.
- p-map-skip / skip: readme.md API, index.js public API, upstream tests; confidence high; execution case C06.
- p-map-reject / reject: readme.md API, index.js public API, upstream tests; confidence high; execution case C07.
- p-map-aggregate / aggregate: readme.md API, index.js public API, upstream tests; confidence high; execution case C08.
- p-map-validate / validate: readme.md API, index.js public API, upstream tests; confidence high; execution case C09.
- p-map-abort / abort: readme.md API, index.js public API, upstream tests; confidence high; execution case C10.

Excluded functionality is recorded in feature-inventory.md. No baseline deviations are intentionally made normative.
