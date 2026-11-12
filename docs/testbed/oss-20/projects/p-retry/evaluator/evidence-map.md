# Evidence map

Explicit intent: pinned readme.md API sections and index.d.ts signatures. Observed source evidence: pinned index.js public entry points and test.js/test directory contract tests. These artifacts are retained in original-snapshot.tar.gz. Source inspection informed scope, but does not count as execution. Each independent case was derived from the stated goal and is executed by probes.mjs. No candidate implementation or original test code is imported by the probes.

- p-retry-success / success: readme.md API, index.js public API, upstream tests; confidence high; execution case C01.
- p-retry-retry / retry: readme.md API, index.js public API, upstream tests; confidence high; execution case C02.
- p-retry-exhaust / exhaust: readme.md API, index.js public API, upstream tests; confidence high; execution case C03.
- p-retry-zero / zero: readme.md API, index.js public API, upstream tests; confidence high; execution case C04.
- p-retry-abort-error / abort-error: readme.md API, index.js public API, upstream tests; confidence high; execution case C05.
- p-retry-hook / hook: readme.md API, index.js public API, upstream tests; confidence high; execution case C06.
- p-retry-policy / policy: readme.md API, index.js public API, upstream tests; confidence high; execution case C07.
- p-retry-signal / signal: readme.md API, index.js public API, upstream tests; confidence high; execution case C08.
- p-retry-validate / validate: readme.md API, index.js public API, upstream tests; confidence high; execution case C09.
- p-retry-wrapper / wrapper: readme.md API, index.js public API, upstream tests; confidence high; execution case C10.
- p-retry-type-error / type-error: readme.md API, index.js public API, upstream tests; confidence high; execution case C11.

Excluded functionality is recorded in feature-inventory.md. No baseline deviations are intentionally made normative.
