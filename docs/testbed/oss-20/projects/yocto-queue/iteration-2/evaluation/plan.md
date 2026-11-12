# Independent evaluation plan

Written from the iteration-2 bundle and acceptance cases before reading frozen source or builder reports.

Run the unchanged stable evaluator and every iteration-1 independent probe on the frozen build and frozen original, preserving IDs and recording exact commands and plain result arrays. Re-run every non-pass before judging it against the contract. Compare only matching IDs. Review implementation quality separately from functional results; no pinned judge is run. Keep frozen inputs, suites, and engine immutable.

- C01: yocto-queue-empty/empty: New queues have size 0; dequeue and peek on empty return undefined.
- C02: yocto-queue-fifo/fifo: enqueue accepts values and dequeue returns them FIFO, decreasing size.
- C03: yocto-queue-peek/peek: peek observes the head without removal.
- C04: yocto-queue-values/values: undefined, null, false and object identities are preserved.
- C05: yocto-queue-iterate/iterate: Iteration yields FIFO values without consuming them.
- C06: yocto-queue-clear/clear: clear removes all entries and the instance remains reusable.
- C07: yocto-queue-drain/drain: Fully consuming drain yields FIFO values and empties the queue.
- C08: yocto-queue-partial-drain/partial-drain: A partial drain consumes only yielded items.
- C09: yocto-queue-refill/refill: Repeated emptying and refilling does not retain stale values.
- C10: yocto-queue-partial-drain/partial-drain: Stopping after one drained item leaves the rest available in FIFO order.

Scope requirements:
- yocto-queue-empty: New queues have size 0; dequeue and peek on empty return undefined.
- yocto-queue-fifo: enqueue accepts values and dequeue returns them FIFO, decreasing size.
- yocto-queue-peek: peek observes the head without removal.
- yocto-queue-values: undefined, null, false and object identities are preserved.
- yocto-queue-iterate: Iteration yields FIFO values without consuming them.
- yocto-queue-clear: clear removes all entries and the instance remains reusable.
- yocto-queue-drain: Fully consuming drain yields FIFO values and empties the queue.
- yocto-queue-partial-drain: A partial drain consumes only yielded items.
- yocto-queue-refill: Repeated emptying and refilling does not retain stale values.
