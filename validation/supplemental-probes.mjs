import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./supplemental-cases.json', import.meta.url), 'utf8'));
const candidateEntry = process.argv[3] ?? resolve(process.argv[2], 'index.js');
const api = await import(pathToFileURL(candidateEntry).href);

const checks = {
  async 'quick-lru-R01'() {
    const originalNow = Date.now;
    let now = 10_000;
    Date.now = () => now;
    try {
      const evictions = [];
      const cache = new api.default({maxSize: 6, maxAge: 30, onEviction: (...args) => evictions.push(args)});
      const key = {};
      const initial = {};
      const refresh = {};
      assert.ok(cache instanceof Map);
      assert.equal(cache.maxAge, 30);
      assert.equal(cache.set(key, initial), cache);
      cache.set('permanent', undefined, {maxAge: Infinity});
      now += 10;
      assert.equal(cache.expiresIn(key), 20);
      cache.set(key, refresh, {maxAge: 100});
      now += 21;
      assert.equal(cache.get(key), refresh);
      assert.equal(cache.expiresIn(key), 79);
      assert.equal(cache.expiresIn('permanent'), Infinity);
      assert.equal(cache.has('permanent'), true);
      assert.deepEqual(evictions, []);
      now += 79;
      assert.ok(cache.expiresIn(key) <= 0);
      assert.deepEqual(evictions, []);
      assert.equal(cache.peek(key), undefined);
      assert.equal(cache.has(key), false);
      assert.equal(cache.expiresIn(key), undefined);
      assert.equal(evictions.length, 1);
      assert.equal(evictions[0][0], key);
      assert.equal(evictions[0][1], refresh);
    } finally { Date.now = originalNow; }
  },
  async 'quick-lru-R02'() {
    const originalNow = Date.now;
    let now = 10_000;
    Date.now = () => now;
    try {
      const evictions = [];
      const cache = new api.default({maxSize: 10, onEviction: (...args) => evictions.push(args)});
      const expired = {};
      const first = {};
      const last = {};
      cache.set('old', first);
      cache.set('expired', expired, {maxAge: 10});
      cache.set('last', last);
      now += 15;
      cache.evict(100);
      assert.deepEqual([...cache.entries()], [['last', last]]);
      assert.equal(cache.get('last'), last);
      assert.equal(evictions.length, 2);
      const observed = new Map(evictions);
      assert.equal(observed.get('expired'), expired);
      assert.equal(observed.get('old'), first);
      assert.equal(cache.delete('last'), true);
      assert.equal(cache.delete('last'), false);
      cache.set('again', last);
      assert.equal(cache.peek('again'), last);
      cache.clear();
      assert.equal(cache.size, 0);
      assert.equal(evictions.length, 2);
    } finally { Date.now = originalNow; }
  },
  async 'quick-lru-R03'() {
    const cache = new api.default({maxSize: 5});
    const key = {};
    const first = {};
    const last = {};
    cache.set(key, first).set('separate', undefined).set(key, false).set(key, last);
    assert.equal(cache.size, 2);
    assert.equal(cache.peek(key), last);
    for (const entries of [cache, cache.entries(), cache.entriesAscending(), cache.entriesDescending()]) {
      const pairs = [...entries];
      assert.equal(pairs.length, 2);
      assert.equal(pairs.filter(([item]) => item === key).length, 1);
      assert.equal(new Map(pairs).get(key), last);
    }
    const receiver = {};
    let seen = 0;
    cache.forEach(function (value, entryKey, owner) {
      assert.equal(this, receiver);
      assert.equal(owner, cache);
      if (entryKey === key) { seen++; assert.equal(value, last); }
    }, receiver);
    assert.equal(seen, 1);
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
