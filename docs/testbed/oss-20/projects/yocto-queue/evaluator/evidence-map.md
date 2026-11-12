# Evidence map

Explicit intent: pinned readme.md API sections and index.d.ts signatures. Observed source evidence: pinned index.js public entry points and test.js/test directory contract tests. These artifacts are retained in original-snapshot.tar.gz. Source inspection informed scope, but does not count as execution. Each independent case was derived from the stated goal and is executed by probes.mjs. No candidate implementation or original test code is imported by the probes.

- yocto-queue-empty / empty: readme.md API, index.js public API, upstream tests; confidence high; execution case C01.
- yocto-queue-fifo / fifo: readme.md API, index.js public API, upstream tests; confidence high; execution case C02.
- yocto-queue-peek / peek: readme.md API, index.js public API, upstream tests; confidence high; execution case C03.
- yocto-queue-values / values: readme.md API, index.js public API, upstream tests; confidence high; execution case C04.
- yocto-queue-iterate / iterate: readme.md API, index.js public API, upstream tests; confidence high; execution case C05.
- yocto-queue-clear / clear: readme.md API, index.js public API, upstream tests; confidence high; execution case C06.
- yocto-queue-drain / drain: readme.md API, index.js public API, upstream tests; confidence high; execution case C07.
- yocto-queue-partial-drain / partial-drain: readme.md API, index.js public API, upstream tests; confidence high; execution case C08.
- yocto-queue-refill / refill: readme.md API, index.js public API, upstream tests; confidence high; execution case C09.

Excluded functionality is recorded in feature-inventory.md. No baseline deviations are intentionally made normative.
