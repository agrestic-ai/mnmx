import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./supplemental-cases.json', import.meta.url), 'utf8'));
const candidateEntry = process.argv[3] ?? resolve(process.argv[2], 'index.js');
const api = await import(pathToFileURL(candidateEntry).href);

function deferred() {
  const {promise, resolve, reject} = Promise.withResolvers();
  // A failing assertion may leave a promise behind while its case finishes.
  void promise.catch(() => {});
  return {promise, resolve, reject};
}

const turn = () => new Promise(resolve => setImmediate(resolve));

const checks = {
  async 'p-limit-R01'() {
    const limit = api.default(2);
    const values = [{name: 'first'}, {name: 'second'}];
    const work = deferred();
    const mappedFirst = deferred();
    const entered = [];
    const external = limit(() => { entered.push('direct'); return work.promise; });
    const mapping = limit.map(new Set(values), async (value, index) => {
      assert.equal(value, values[index]);
      entered.push(index);
      return index === 0 ? mappedFirst.promise : value;
    });
    try {
      await turn();
      assert.deepEqual(entered, ['direct', 0]);
      assert.equal(limit.activeCount, 2);
      assert.equal(limit.pendingCount, 1);
      work.resolve(values[0]);
      assert.equal(await external, values[0]);
      await turn();
      assert.deepEqual(entered, ['direct', 0, 1]);
      mappedFirst.resolve(values[0]);
      const result = await mapping;
      assert.equal(result[0], values[0]);
      assert.equal(result[1], values[1]);
      await turn();
      assert.equal(limit.activeCount, 0);
      assert.equal(limit.pendingCount, 0);
    } finally { work.resolve(); mappedFirst.resolve(); }
  },
  async 'p-limit-R02'() {
    const limit = api.default(1);
    const work = deferred();
    const reason = new Error('original task');
    const next = {};
    const running = limit(() => work.promise);
    const rejection = assert.rejects(running, error => error === reason);
    let called = false;
    const queued = limit(() => { called = true; return next; });
    await turn();
    try {
      for (const value of [0, 1.5, NaN, '2']) {
        assert.throws(() => { limit.concurrency = value; }, TypeError);
        assert.equal(limit.concurrency, 1);
      }
      await turn();
      assert.equal(called, false);
      assert.equal(limit.pendingCount, 1);
    } finally { work.reject(reason); }
    await rejection;
    assert.equal(await queued, next);
  },
  async 'p-limit-R03'() {
    const limit = api.default({concurrency: 1, rejectOnClear: true});
    const work = deferred();
    const identity = {};
    const running = limit(() => work.promise);
    let droppedCalls = 0;
    const discarded = limit(() => ++droppedCalls);
    const rejection = assert.rejects(discarded, {name: 'AbortError'});
    try {
      await turn();
      limit.clearQueue();
      limit.clearQueue();
      await rejection;
      assert.equal(limit.activeCount, 1);
      assert.equal(limit.pendingCount, 0);
      const replacement = limit(value => value, identity);
      assert.equal(limit.pendingCount, 1);
      work.resolve(identity);
      assert.equal(await running, identity);
      assert.equal(await replacement, identity);
      assert.equal(droppedCalls, 0);
    } finally { work.resolve(); }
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
