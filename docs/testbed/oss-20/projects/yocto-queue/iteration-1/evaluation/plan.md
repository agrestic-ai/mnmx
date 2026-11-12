# Independent evaluation plan

Written before inspecting frozen source or builder report. Inputs: iteration goals and acceptance cases only.

Run the preserved stable evaluator against frozen candidate and independently extracted original; inspect every mapped status. Add at least three independently designed edge/negative cases within stated goals, run against both, and distinguish clear requirement failures from baseline defects and unstated compatibility expectations. Do not assess source similarity.

## Requirement scope

- yocto-queue-empty: New queues have size 0; dequeue and peek on empty return undefined.
- yocto-queue-fifo: enqueue accepts values and dequeue returns them FIFO, decreasing size.
- yocto-queue-peek: peek observes the head without removal.
- yocto-queue-values: undefined, null, false and object identities are preserved.
- yocto-queue-iterate: Iteration yields FIFO values without consuming them.
- yocto-queue-clear: clear removes all entries and the instance remains reusable.
- yocto-queue-drain: Fully consuming drain yields FIFO values and empties the queue.
- yocto-queue-partial-drain: A partial drain consumes only yielded items.
- yocto-queue-refill: Repeated emptying and refilling does not retain stale values.

## Stable cases

- C01: New queues have size 0; dequeue and peek on empty return undefined.
- C02: enqueue accepts values and dequeue returns them FIFO, decreasing size.
- C03: peek observes the head without removal.
- C04: undefined, null, false and object identities are preserved.
- C05: Iteration yields FIFO values without consuming them.
- C06: clear removes all entries and the instance remains reusable.
- C07: Fully consuming drain yields FIFO values and empties the queue.
- C08: A partial drain consumes only yielded items.
- C09: Repeated emptying and refilling does not retain stale values.
- C10: Stopping after one drained item leaves the rest available in FIFO order.

## Additional coverage

Exercise boundary values, asynchronous failures, repeated reuse, and identity preservation where applicable. Gate only stated requirements; document implementation quality separately. Preserve frozen artifacts and suite.
