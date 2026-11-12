import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'p-retry-B01'() {
    const main = api.default;
    const errors = Array.from({length: 3}, (_, index) => new Error(String(index)));
    const failures = [];
    const returned = {};
    const result = await main(async attempt => {
      if (attempt <= errors.length) throw errors[attempt - 1];
      return returned;
    }, {
      retries: 3,
      minTimeout: 5,
      factor: 3,
      maxTimeout: 20,
      onFailedAttempt: context => {
        assert.equal(context.error, errors[failures.length]);
        failures.push([
          context.attemptNumber, context.retriesLeft, context.retriesConsumed, context.retryDelay,
        ]);
      },
    });
    assert.equal(result, returned);
    assert.deepEqual(failures, [[1, 3, 0, 5], [2, 2, 1, 15], [3, 1, 2, 20]]);
  },
  async 'p-retry-B02'() {
    const value = {};
    let calls = 0;
    const owner = {
      run: api.makeRetriable(async function (first, second) {
        assert.equal(this, owner);
        assert.equal(first, value);
        assert.equal(second, 17);
        if (++calls === 1) throw new Error('retry this call');
        return first;
      }, {retries: 1, minTimeout: 0}),
    };
    assert.equal(await owner.run(value, 17), value);
    assert.equal(calls, 2);
  },
  async 'p-retry-B03'() {
    const main = api.default;
    const errors = [new Error('first'), new Error('last')];
    const attempts = [];
    await assert.rejects(main(async attempt => {
      attempts.push(attempt);
      throw errors[attempt - 1];
    }, {retries: 1, minTimeout: 0}), error => error === errors[1]);
    assert.deepEqual(attempts, [1, 2]);
  },
  async 'p-retry-B04'() {
    const main = api.default;
    let calls = 0;
    const abort = new api.AbortError('stop this operation');
    await assert.rejects(main(() => {
      calls++;
      throw abort;
    }, {retries: Infinity, minTimeout: 0}), error =>
      error instanceof Error && error !== abort && error.message === 'stop this operation');
    assert.equal(calls, 1);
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
