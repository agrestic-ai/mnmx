import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'p-map-B01'() {
    const main = api.default;
    const gate = Promise.withResolvers();
    const errors = [new Error('first'), new Error('second')];
    const completed = [];
    const mapping = main([0, 1, 2], async (value) => {
      if (value === 0) await gate.promise;
      completed.push(value);
      if (value === 1) gate.resolve();
      if (value < 2) throw errors[value];
      return value;
    }, {concurrency: 2, stopOnError: false});
    await assert.rejects(mapping, error => {
      assert.ok(error instanceof AggregateError);
      assert.equal(error.errors.length, 2);
      assert.equal(error.errors[0], errors[0]);
      assert.equal(error.errors[1], errors[1]);
      return true;
    });
    assert.deepEqual([...completed].sort(), [0, 1, 2]);
    assert.ok(completed.indexOf(1) < completed.indexOf(0));
  },
  async 'p-map-B02'() {
    const main = api.default;
    async function* source() {
      yield undefined;
      yield 'omit';
      yield false;
      yield 'last';
    }
    const visited = new Map();
    const result = await main(source(), async (value, index) => {
      visited.set(index, value);
      return value === 'omit' ? api.pMapSkip : value;
    }, {concurrency: 2});
    assert.deepEqual(result, [undefined, false, 'last']);
    assert.deepEqual([...visited].sort(([left], [right]) => left - right), [
      [0, undefined], [1, 'omit'], [2, false], [3, 'last'],
    ]);
  },
  async 'p-map-B03'() {
    const main = api.default;
    for (const concurrency of [-1, 1.5, NaN, '2', -Infinity, null]) {
      let invocations = 0;
      await assert.rejects(main([1], () => invocations++, {concurrency}), TypeError);
      assert.equal(invocations, 0);
    }
    assert.deepEqual(await main([1, 2], value => value * 2, {concurrency: Infinity}), [2, 4]);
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
