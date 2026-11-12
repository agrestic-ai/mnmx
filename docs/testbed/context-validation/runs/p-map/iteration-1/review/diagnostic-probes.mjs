import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./diagnostic-cases.json', import.meta.url), 'utf8'));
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
  async 'p-map-R05'() {
    const controller = new AbortController();
    const held = deferred();
    const entered = deferred();
    const reason = {};
    const result = api.default([1, 2], value => {
      entered.resolve();
      return held.promise.then(() => value);
    }, {concurrency: 1, signal: controller.signal});
    const rejection = assert.rejects(result, error => error === reason);
    try {
      await entered.promise;
      controller.abort(reason);
      await rejection;
    } finally { held.resolve(); }
  },
  async 'p-map-R06'() {
    let finalized = false;
    const error = new Error('mapper');
    function* source() {
      try { yield 1; yield 2; }
      finally { finalized = true; }
    }
    await assert.rejects(api.default(source(), () => { throw error; }, {concurrency: 1}), reason => reason === error);
    await turn();
    assert.equal(finalized, true);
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
