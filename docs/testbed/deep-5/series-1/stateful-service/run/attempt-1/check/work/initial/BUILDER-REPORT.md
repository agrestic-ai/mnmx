Implemented the documented HTTP service using serialized request processing and atomic file replacement. Idempotency records store canonicalized request bodies and original responses. Assumes one server owns the file, as specified.

Validation: a Node integration test exercised empty storage, creation, concurrent conditional updates, replay, restart persistence, and failed writes followed by recovery. All passed on loopback. No external test feedback was supplied.
