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
  async 'p-retry-R03'() {
    const controller = new AbortController();
    const reported = deferred();
    const reason = {kind: 'stop'};
    let calls = 0;
    const retrying = api.default(() => {
      calls++;
      throw new Error('retry');
    }, {retries: 1, minTimeout: 750, signal: controller.signal, onFailedAttempt: reported.resolve});
    const rejection = assert.rejects(retrying, error => error === reason);
    await reported.promise;
    await turn();
    controller.abort(reason);
    await rejection;
    assert.equal(calls, 1);
  },
  async 'p-retry-R04'() {
    const controller = new AbortController();
    const entered = deferred();
    const work = deferred();
    const reason = {kind: 'stop'};
    const retrying = api.default(() => { entered.resolve(); return work.promise; }, {signal: controller.signal});
    const rejection = assert.rejects(retrying, error => error === reason);
    await entered.promise;
    controller.abort(reason);
    work.resolve('late success');
    await rejection;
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
