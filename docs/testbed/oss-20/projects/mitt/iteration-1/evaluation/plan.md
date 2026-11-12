# Independent pre-inspection plan

Prepared from frozen-input goals/README and acceptance cases before opening frozen implementation or builder report.

Requirement: Create independent synchronous event emitters. all is the supplied Map or a new Map; keys may be strings/symbols. on appends handlers, allowing duplicates; emit invokes matching handlers in registration order with payload identity then wildcard handlers with (type,payload). Methods work detached from their object. off(type,handler) removes one matching registration and ignores absent handlers; off(type) removes all for that type. all.clear removes every registration. Matching handler iteration is a snapshot: handlers removed during a dispatch still run for that dispatch, additions wait until next. Handler exceptions propagate and stop subsequent delivery.

Run all ten stable assertions, preserving their source and semantics. Re-extract the original snapshot and repeat through original-adapter.mjs. Add these independent requirement-derived edges: detached-off, wildcard-symbol, reentrant. Review failures twice and classify goals versus baseline behavior; do not require architecture or excluded behavior. Check ESM packaging and inspect source only after this plan is saved.
