import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'yocto-queue-B01'() {
    const main = api.default;
    const queue = new main();
    assert.equal(queue.drain().next().done, true);
    const item = {};
    queue.enqueue(undefined);
    queue.enqueue(item);
    const drain = queue.drain();
    assert.deepEqual(drain.next(), {done: false, value: undefined});
    assert.equal(queue.size, 1);
    assert.deepEqual(drain.next(), {done: false, value: item});
    assert.equal(drain.next().done, true);
    assert.equal(queue.size, 0);
  },
  async 'yocto-queue-B02'() {
    const main = api.default;
    const first = new main();
    const second = new main();
    const value = {};
    first.enqueue(value);
    first.enqueue(0);
    second.enqueue(value);
    assert.equal(first.dequeue(), value);
    first.enqueue(false);
    assert.equal(second.peek(), value);
    assert.deepEqual([...first], [0, false]);
    assert.equal(first.dequeue(), 0);
    assert.equal(first.dequeue(), false);
    assert.equal(second.size, 1);
  },
  async 'yocto-queue-B03'() {
    const main = api.default;
    const queue = new main();
    queue.enqueue('first');
    queue.enqueue('second');
    assert.equal(queue.dequeue(), 'first');
    queue.enqueue('third');
    queue.clear();
    queue.clear();
    assert.equal(queue.peek(), undefined);
    assert.equal(queue.dequeue(), undefined);
    assert.deepEqual([...queue], []);
    assert.equal(queue.size, 0);
    queue.enqueue('refill');
    assert.deepEqual([...queue.drain()], ['refill']);
  },
};

const candidate = process.argv[2];
const entry = process.argv[3] ?? resolve(candidate, 'index.js');
const api = await import(pathToFileURL(entry).href);
const results = [];

for (const entry of cases) {
  let timer;
  try {
    await Promise.race([
      checks[entry.id](),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Case exceeded 3000 ms')), 3000);
      }),
    ]);
    results.push({...entry, status: 'pass', detail: entry.scenario});
  } catch (error) {
    results.push({...entry, status: 'fail', detail: error?.stack ?? String(error)});
  } finally {
    clearTimeout(timer);
  }
}
console.log(JSON.stringify(results, null, 2));
