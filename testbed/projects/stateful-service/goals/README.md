# Durable JSON resource service

Implement a standalone Node ESM index.mjs named export createServer({file}), async or sync, yielding an unlistened node:http Server. No dependencies or external services. The caller listens on loopback port 0. Read this README as the complete benchmark contract. Implement durable resource mutations, optimistic concurrency and durable idempotent creates; errors leave committed state unchanged.

**empty**: GET /items returns 200 [] for a missing file.

**create**: POST /items with JSON {id,value} creates {id,value,version:1}, status 201. IDs are nonempty ASCII letters/digits/hyphen/underscore; value is any JSON value. GET /items/:id returns it.

**list**: GET /items returns resources sorted by id using ascending JS string order, with values intact.

**update**: PUT /items/:id body {value} and If-Match decimal version replaces value, increments version once, returns 200 resource. Missing If-Match: 428; stale: 412; missing id:404.

**delete**: DELETE /items/:id requires If-Match, returns 200 deleted resource. Subsequent GET is 404. Missing precondition:428; stale:412.

**idempotency**: POST accepts optional Idempotency-Key. Same key and structurally equal body returns original 201 resource even after update/restart; different body for same key returns409. Key is scoped to this file and never consumed by failed creates.

**conflict**: Duplicate id POST returns409 and changes nothing. Invalid JSON/schema/id returns400. Unknown route returns404. Errors have JSON {error:nonempty string}; extra fields allowed.

**durable**: Successful response follows durable persistence; close and new createServer on same file preserves resources, versions and idempotency records. File encoding is implementation-defined.

**concurrent**: Concurrent PUTs with the same current If-Match admit exactly one200; others412. No lost commits; server remains usable after errors.

**failure**: A write failure returns500 JSON error without committing memory or consuming idempotency key; subsequent reads show prior state and successful writes work after storage restored.

Only the routes and methods above exist. JSON request objects have exactly the documented keys; invalid top-level type, extra keys, or missing required keys are400. GET ignores query strings. All responses, including errors, use application/json. No headers beyond Content-Type and If-Match and Idempotency-Key are required. Malformed If-Match is400. Version starts at1 and is a positive integer; idempotency equality ignores object key order. PUT/DELETE preconditions check resource existence first. DELETE returns the resource as it existed before deletion. Idempotent replay precedes duplicate-id checks. Body is UTF-8 JSON, <=16KiB; larger bodies are outside scope. Only one server owns a file at a time. The parent directory exists on startup. During a failed write it may temporarily be renamed; restore it and retry. createServer must not throw for a missing file. Existing malformed storage must reject creation rather than silently reset. No authentication, multi-process locking, streaming, pagination, PATCH, CORS, crash injection or upstream API compatibility. Atomic whole-file replacement or equivalent durability is required, but fsync/power-loss guarantees are excluded.

For HTTP error messages, apply the errors.humane review goal. Describe the refusal in the API caller's terms and give a supported recovery step. When another version of the item may exist, let the caller inspect it before deciding whether to update or delete. Preserve the documented status codes and JSON error shape.

The goals.json array uses stable goal id and acceptance keys; owner/review/hold/measure are metadata, not runtime APIs. Deliver only index.mjs and optional local support files.
