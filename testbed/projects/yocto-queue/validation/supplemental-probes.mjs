import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./supplemental-cases.json', import.meta.url), 'utf8'));
const candidateEntry = process.argv[3] ?? resolve(process.argv[2], 'index.js');
const api = await import(pathToFileURL(candidateEntry).href);

const checks = {
  async 'yocto-queue-R01'() {
    const first = new api.default();
    const second = new api.default();
    const queues = [first, second];
    const model = [[], []];
    const token = {};
    const values = [undefined, null, false, 0, NaN, token, Symbol('item')];
    for (let step = 0; step < 84; step++) {
      const index = step % 2;
      const queue = queues[index];
      const expected = model[index];
      const operation = (step * 17 + Math.floor(step / 5)) % 13;
      if (operation < 7) {
        const value = values[operation];
        expected.push(value);
        queue.enqueue(value);
      } else if (operation < 10) {
        assert.equal(queue.dequeue(), expected.shift());
      } else if (operation === 10) {
        queue.clear();
        expected.length = 0;
      } else {
        assert.equal(queue.peek(), expected[0]);
      }
      for (let side = 0; side < queues.length; side++) {
        assert.equal(queues[side].size, model[side].length);
        assert.equal(queues[side].peek(), model[side][0]);
        const snapshot = [...queues[side]];
        assert.equal(snapshot.length, model[side].length);
        snapshot.forEach((value, position) => assert.equal(value, model[side][position]));
      }
    }
  },
  async 'yocto-queue-R02'() {
    const queue = new api.default();
    const identity = {};
    for (const value of [undefined, identity, false, null]) queue.enqueue(value);
    const seen = [];
    for (const value of queue.drain()) {
      seen.push(value);
      assert.equal(queue.size, 4 - seen.length);
      if (seen.length === 2) break;
    }
    assert.equal(seen[0], undefined);
    assert.equal(seen[1], identity);
    assert.deepEqual([...queue], [false, null]);
    assert.deepEqual([...queue.drain()], [false, null]);
    assert.deepEqual(queue.drain().next(), {done: true, value: undefined});
    queue.enqueue(identity);
    assert.equal(queue.peek(), identity);
    assert.equal(queue.dequeue(), identity);
    assert.equal(queue.size, 0);
  },
  async 'yocto-queue-R03'() {
    const queue = new api.default();
    const identity = {};
    queue.enqueue(identity);
    queue.enqueue(undefined);
    const a = queue[Symbol.iterator]();
    const b = queue[Symbol.iterator]();
    assert.equal(a.next().value, identity);
    assert.equal(a.next().done, false);
    assert.equal(b.next().value, identity);
    assert.deepEqual(b.next(), {value: undefined, done: false});
    assert.equal(a.next().done, true);
    assert.equal(b.next().done, true);
    assert.equal(queue.size, 2);
    assert.equal(queue.dequeue(), identity);
    assert.equal(queue.dequeue(), undefined);
  },
};

const results = [];
for (const {id, goalId, entryId} of cases) {
  let timeout;
  try {
    await Promise.race([
      checks[id](),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Case exceeded 3000 ms')), 3000);
      }),
    ]);
    results.push({id, goalId, entryId, status: 'pass', detail: 'Observable assertions passed.'});
  } catch (error) {
    results.push({id, goalId, entryId, status: 'fail', detail: String(error)});
  } finally {
    clearTimeout(timeout);
  }
}
console.log(JSON.stringify(results, null, 2));
