import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./diagnostic-cases.json', import.meta.url), 'utf8'));
const candidateEntry = process.argv[3] ?? resolve(process.argv[2], 'index.js');
const api = await import(pathToFileURL(candidateEntry).href);

const checks = {
  async 'quick-lru-R04'() {
    const originalNow = Date.now;
    let now = 10_000;
    Date.now = () => now;
    try {
      const cache = new api.default({maxSize: 2, maxAge: 10});
      cache.set('expired', true);
      now += 25;
      assert.equal(cache.expiresIn('expired'), -15);
      assert.equal(cache.has('expired'), false);
      assert.equal(cache.expiresIn('expired'), undefined);
    } finally { Date.now = originalNow; }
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
