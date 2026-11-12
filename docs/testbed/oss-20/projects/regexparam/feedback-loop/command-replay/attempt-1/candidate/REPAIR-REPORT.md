# Repair report

Changed injection to remove absent optional and wildcard segments using a distinct sentinel, preserving only trailing slashes present in the route. Required missing parameters continue to retain their markers.

Added regression coverage for missing final optional and wildcard segments, an explicit trailing slash, and a missing optional segment before a static segment.

Validation: bundled Node.js `node --test` passed both local tests. `npm test` could not run because npm is not on PATH; its configured command is `node --test`.
