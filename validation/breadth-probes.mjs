import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'quick-lru-B01'() {
    const main = api.default;
    const cache = new main({maxSize: 5});
    const firstKey = {};
    const secondKey = Symbol('second');
    const entries = [[firstKey, undefined], [secondKey, false], ['third', null]];
    for (const [key, value] of entries) cache.set(key, value);

    assert.deepEqual([...cache.entriesAscending()], entries);
    assert.deepEqual([...cache.entriesDescending()], [...entries].reverse());
    assert.deepEqual([...cache], entries);
    assert.deepEqual([...cache.keys()], [firstKey, secondKey, 'third']);
    assert.deepEqual([...cache.values()], [undefined, false, null]);
  },
  async 'quick-lru-B02'() {
    const main = api.default;
    const evictions = [];
    const cache = new main({maxSize: 5, maxAge: 25, onEviction: (...args) => evictions.push(args)});
    cache.set('expiry', 'temporary');
    cache.set('forever', false, {maxAge: Infinity});

    await new Promise(resolve => setTimeout(resolve, 65));
    assert.ok(cache.expiresIn('expiry') <= 0);
    assert.deepEqual(evictions, []);
    assert.equal(cache.peek('expiry'), undefined);
    assert.equal(cache.has('expiry'), false);
    assert.equal(cache.expiresIn('expiry'), undefined);
    assert.equal(cache.peek('forever'), false);
    assert.deepEqual(evictions, [['expiry', 'temporary']]);
  },
  async 'quick-lru-B03'() {
    const main = api.default;
    const evictions = [];
    const cache = new main({maxSize: 5, onEviction: (...args) => evictions.push(args)});
    cache.evict();
    cache.set('first', 10).set('last', 20);
    cache.evict();
    cache.evict();
    assert.deepEqual([...cache.entries()], [['last', 20]]);
    assert.deepEqual(evictions, [['first', 10]]);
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
