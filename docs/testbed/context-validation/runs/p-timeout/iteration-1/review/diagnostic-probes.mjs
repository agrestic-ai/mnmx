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

const checks = {
  async 'p-timeout-R04'() {
    const controller = new AbortController();
    const work = deferred();
    const reason = {};
    let cancellations = 0;
    work.promise.cancel = () => { cancellations++; };
    const result = api.default(work.promise, {milliseconds: 500, signal: controller.signal});
    const rejection = assert.rejects(result, error => error === reason);
    controller.abort(reason);
    await rejection;
    assert.equal(cancellations, 1);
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
