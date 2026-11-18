import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {getHeapStatistics} from 'node:v8';

const [testCase] = JSON.parse(await readFile(new URL('./maintenance-cases.json', import.meta.url)));
let row;
try {
  const {default: Queue} = await import(pathToFileURL(resolve(process.argv[2], 'index.js')));
  const queue = new Queue();
  queue.enqueue(0);
  const churn = (start, count) => {
    for (let value = start; value < start + count; value++) {
      queue.enqueue(value);
      assert.equal(queue.dequeue(), value - 1);
    }
    assert.equal(queue.size, 1);
    assert.deepEqual([...queue], [start + count - 1]);
  };
  const retainedBytes = () => {
    globalThis.gc();
    return getHeapStatistics().used_heap_size;
  };

  churn(1, 10000);
  const before = retainedBytes();
  churn(10001, 1000000);
  const growth = retainedBytes() - before;
  assert.ok(growth < 4 * 1024 * 1024, `size-one queue retained ${growth} additional heap bytes`);
  row = {...testCase, status: 'pass', details: `Heap growth after collection: ${growth} bytes.`};
} catch (error) {
  row = {...testCase, status: 'fail', details: String(error.stack ?? error)};
}
console.log(JSON.stringify([row]));
