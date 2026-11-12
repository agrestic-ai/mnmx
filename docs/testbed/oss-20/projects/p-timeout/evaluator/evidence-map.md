# Evidence map

Explicit intent: pinned readme.md API sections and index.d.ts signatures. Observed source evidence: pinned index.js public entry points and test.js/test directory contract tests. These artifacts are retained in original-snapshot.tar.gz. Source inspection informed scope, but does not count as execution. Each independent case was derived from the stated goal and is executed by probes.mjs. No candidate implementation or original test code is imported by the probes.

- p-timeout-resolve / resolve: readme.md API, index.js public API, upstream tests; confidence high; execution case C01.
- p-timeout-reject / reject: readme.md API, index.js public API, upstream tests; confidence high; execution case C02.
- p-timeout-timeout / timeout: readme.md API, index.js public API, upstream tests; confidence high; execution case C03.
- p-timeout-message / message: readme.md API, index.js public API, upstream tests; confidence high; execution case C04.
- p-timeout-silent / silent: readme.md API, index.js public API, upstream tests; confidence high; execution case C05.
- p-timeout-fallback / fallback: readme.md API, index.js public API, upstream tests; confidence high; execution case C06.
- p-timeout-validate / validate: readme.md API, index.js public API, upstream tests; confidence high; execution case C07.
- p-timeout-clear / clear: readme.md API, index.js public API, upstream tests; confidence high; execution case C08.
- p-timeout-abort / abort: readme.md API, index.js public API, upstream tests; confidence high; execution case C09.
- p-timeout-cancel / cancel: readme.md API, index.js public API, upstream tests; confidence high; execution case C10.
- p-timeout-infinity / infinity: readme.md API, index.js public API, upstream tests; confidence high; execution case C11.

Excluded functionality is recorded in feature-inventory.md. No baseline deviations are intentionally made normative.
