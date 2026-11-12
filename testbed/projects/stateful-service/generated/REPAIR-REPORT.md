# Repair report

Buffered request bytes before decoding UTF-8 so a multi-byte character split across HTTP chunks is preserved. The create requirement says “value is any JSON value”; the README specifies UTF-8 JSON and does not exclude transport chunk boundaries.

Validation: `node --test regression.test.mjs` passed with loopback access (1 test), covering split bytes in POST and PUT and persistence across restart. The initial sandboxed run could not listen (EPERM); the same test passed with elevated access.
