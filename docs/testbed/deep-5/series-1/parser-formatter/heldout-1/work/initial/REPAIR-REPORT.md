# Repair report

Escaped DEL in quoted keys using the same string encoding as values. The roundtrip requirement includes “including empty containers and keys requiring quotes.” The README requires escaping unescaped U+007F and does not exclude such keys.

Validation: `node --test regression.test.mjs` passed (1 test), covering top-level and nested DEL keys, values, and formatting idempotence.
