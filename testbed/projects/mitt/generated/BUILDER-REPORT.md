# Builder report

## Delivered

This directory contains a dependency-free ESM implementation of the requested mitt compatibility slice:

- `package.json` declares `type: module` and exposes `index.js`.
- `index.js` exports the default `mitt(optionalMap)` factory with `all`, `on`, `off`, and `emit`.
- `test/mitt.test.js` contains behavioral tests for the observable contracts.

Each call creates independent closure-backed methods. Registrations preserve order and duplicates. Event dispatch is synchronous, passes payloads by identity, dispatches typed handlers before wildcard handlers, and snapshots each handler list before iterating it. Handler errors propagate and naturally stop the current dispatch. Removing a specified handler removes its first matching registration; removing by type deletes that key. An emptied type is deleted from the Map.

## Assumptions and ambiguity

- The README permits either omitting a type key or retaining an empty handler array after `off(type)`. This implementation deletes the key.
- `off(type)` is distinguished from `off(type, handler)` by whether the second argument is `undefined`. Invalid handlers are explicitly outside scope, so registering or removing an `undefined` handler has no required behavior.
- Wildcard handler mutation timing is excluded. The implementation snapshots the wildcard list when wildcard delivery begins, after typed handlers have run.
- `'*'` is both an allowed string event name and the wildcard registry key in this API shape. Emitting the `'*'` event consequently treats its handlers as typed handlers and then as wildcard handlers, consistent with the stated dispatch contract.

## Validation

Ran `npm test` in this output directory with Node's built-in test runner. All 7 tests passed. They cover synchronous ordered typed/wildcard calls and payload identity, symbol and case-sensitive event names, duplicate removal and remove-all behavior, the supplied Map and `clear()`, emitter isolation and detached methods, typed-handler snapshot semantics under mutation, and exception propagation/short-circuiting.

## Limitations

This reconstruction intentionally does not claim full upstream mitt equivalence. It omits the README exclusions: TypeScript declarations, browser/UMD/CommonJS builds, performance or size guarantees, manually emitted wildcard behavior beyond the stated contract, asynchronous delivery, invalid-handler semantics, and upstream internals or source similarity.
