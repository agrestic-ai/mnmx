# Evidence map

Explicit intent: pinned readme.md API sections and index.d.ts signatures. Observed source evidence: pinned index.js public entry points and test.js/test directory contract tests. These artifacts are retained in original-snapshot.tar.gz. Source inspection informed scope, but does not count as execution. Each independent case was derived from the stated goal and is executed by probes.mjs. No candidate implementation or original test code is imported by the probes.

- quick-lru-validate / validate: readme.md API, index.js public API, upstream tests; confidence high; execution case C01.
- quick-lru-values / values: readme.md API, index.js public API, upstream tests; confidence high; execution case C02.
- quick-lru-delete / delete: readme.md API, index.js public API, upstream tests; confidence high; execution case C03.
- quick-lru-update / update: readme.md API, index.js public API, upstream tests; confidence high; execution case C04.
- quick-lru-pressure / pressure: readme.md API, index.js public API, upstream tests; confidence high; execution case C05.
- quick-lru-expiry / expiry: readme.md API, index.js public API, upstream tests; confidence high; execution case C06.
- quick-lru-ttl / ttl: readme.md API, index.js public API, upstream tests; confidence high; execution case C07.
- quick-lru-iteration / iteration: readme.md API, index.js public API, upstream tests; confidence high; execution case C08.
- quick-lru-resize / resize: readme.md API, index.js public API, upstream tests; confidence high; execution case C09.
- quick-lru-evict / evict: readme.md API, index.js public API, upstream tests; confidence high; execution case C10.

Excluded functionality is recorded in feature-inventory.md. No baseline deviations are intentionally made normative.
