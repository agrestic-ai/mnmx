# Feature inventory

Scope is an intentional practical core, not full package compatibility.

Included public API: Default export Queue class. new Queue(); enqueue(value), dequeue(), peek(), clear(), size getter, synchronous iterator, drain() destructive iterator.

Included contracts:
- yocto-queue-empty: New queues have size 0; dequeue and peek on empty return undefined.
- yocto-queue-fifo: enqueue accepts values and dequeue returns them FIFO, decreasing size.
- yocto-queue-peek: peek observes the head without removal.
- yocto-queue-values: undefined, null, false and object identities are preserved.
- yocto-queue-iterate: Iteration yields FIFO values without consuming them.
- yocto-queue-clear: clear removes all entries and the instance remains reusable.
- yocto-queue-drain: Fully consuming drain yields FIFO values and empties the queue.
- yocto-queue-partial-drain: A partial drain consumes only yielded items.
- yocto-queue-refill: Repeated emptying and refilling does not retain stale values.

Excluded: Internal linked representation, asymptotic benchmarks, TypeScript declarations, concurrent mutation during iteration.

No unresolved scope conflicts. Original code may support additional named exports; those are explicitly outside scope. Full upstream test suites and TypeScript compilation were inspected but not executed.
