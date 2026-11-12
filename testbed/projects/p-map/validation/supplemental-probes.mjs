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
  async 'p-map-R01'() {
    const inputs = [{id: 0}, {id: 1}, {id: 2}, {id: 3}];
    const first = deferred();
    const started = deferred();
    const second = deferred();
    const seen = [];
    let active = 0;
    let peak = 0;
    const source = {
      [Symbol.asyncIterator]() {
        let index = 0;
        return {async next() {
          return index < inputs.length ? {value: Promise.resolve(inputs[index++]), done: false} : {done: true};
        }};
      },
    };
    const mapped = api.default(source, async (value, index) => {
      assert.equal(value, inputs[index]);
      seen.push(index);
      peak = Math.max(peak, ++active);
      if (index === 1) started.resolve();
      try {
        if (index === 0) await first.promise;
        if (index === 1) await second.promise;
        return index === 1 ? api.pMapSkip : value;
      } finally { active--; }
    }, {concurrency: 2});
    try {
      await started.promise;
      assert.deepEqual(seen, [0, 1]);
      second.resolve();
      await turn();
      assert.deepEqual(seen, [0, 1, 2, 3]);
      first.resolve();
      const result = await mapped;
      assert.deepEqual(result.map(value => value.id), [0, 2, 3]);
      assert.equal(result[0], inputs[0]);
      assert.equal(result[1], inputs[2]);
      assert.equal(result[2], inputs[3]);
      assert.equal(peak, 2);
    } finally { first.resolve(); second.resolve(); }
  },
  async 'p-map-R02'() {
    const pending = deferred();
    const second = deferred();
    const entered = deferred();
    const reason = new Error('mapper rejection');
    const mapping = api.default([0, 1, 2], async value => {
      if (value === 0) return pending.promise;
      if (value === 1) { entered.resolve(); return second.promise; }
      return value;
    }, {concurrency: 2});
    const rejection = assert.rejects(mapping, error => error === reason);
    try {
      await entered.promise;
      second.reject(reason);
      await rejection;
    } finally { pending.resolve(); }
  },
  async 'p-map-R03'() {
    const early = deferred();
    const later = deferred();
    const entered = deferred();
    const third = deferred();
    const firstError = new Error('first input');
    const secondError = new Error('second input');
    const result = api.default([0, 1, 2], value => {
      if (value === 0) return early.promise;
      if (value === 1) { entered.resolve(); return later.promise; }
      third.resolve();
      return 'success';
    }, {concurrency: 2, stopOnError: false});
    const rejection = assert.rejects(result, error => {
      assert.ok(error instanceof AggregateError);
      assert.equal(error.errors.length, 2);
      assert.equal(error.errors[0], firstError);
      assert.equal(error.errors[1], secondError);
      return true;
    });
    try {
      await entered.promise;
      later.reject(secondError);
      await third.promise;
      early.reject(firstError);
      await rejection;
    } finally { early.resolve(); later.resolve(); }
  },
  async 'p-map-R04'() {
    const controller = new AbortController();
    controller.abort(null);
    let calls = 0;
    await assert.rejects(api.default([1, 2], () => ++calls, {signal: controller.signal}), reason => reason === null);
    assert.equal(calls, 0);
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
