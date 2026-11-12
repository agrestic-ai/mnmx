import test from 'node:test';
import assert from 'node:assert/strict';
import QuickLRU from '../index.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('validates capacity and preserves identities, undefined and updates', () => {
  for (const maxSize of [0, -1]) assert.throws(() => new QuickLRU({maxSize}), TypeError);
  const cache = new QuickLRU({maxSize: 4});
  assert.ok(cache instanceof Map);
  const key = {}, value = {};
  assert.equal(cache.set(key, value), cache);
  assert.equal(cache.get(key), value);
  cache.set(undefined, undefined);
  assert.equal(cache.has(undefined), true);
  assert.equal(cache.get(undefined), undefined);
  cache.set(key, 2);
  assert.deepEqual([...cache].filter(([k]) => k === key), [[key, 2]]);
  assert.equal(cache.size, 2);
});

test('pressure, deletion and clear have distinct callback behavior', () => {
  const evicted = [];
  const cache = new QuickLRU({maxSize: 3, onEviction: (...pair) => evicted.push(pair)});
  for (let i = 0; i < 10; i++) {
    cache.set(i, i * 2);
    assert.ok(cache.size <= 3);
  }
  assert.equal(cache.has(0), false);
  assert.deepEqual(evicted[0], [0, 0]);
  assert.equal(cache.delete(8), true);
  assert.equal(cache.delete(8), false);
  const before = evicted.length;
  cache.clear();
  assert.equal(cache.size, 0);
  assert.equal(evicted.length, before);
});

test('expiration overrides defaults, notifies on reads, and TTL does not delete', async () => {
  const evicted = [];
  const cache = new QuickLRU({maxSize: 5, maxAge: 40, onEviction: (...pair) => evicted.push(pair)});
  cache.set('short', 'a').set('long', 'b', {maxAge: 1000}).set('forever', undefined, {maxAge: Infinity});
  assert.equal(cache.maxAge, 40);
  assert.equal(cache.expiresIn('absent'), undefined);
  assert.equal(cache.expiresIn('forever'), Infinity);
  assert.ok(cache.expiresIn('short') <= 40 && cache.expiresIn('short') >= 0);
  await wait(100);
  assert.equal(cache.expiresIn('short'), 0);
  assert.equal(evicted.length, 0);
  assert.equal(cache.get('short'), undefined);
  assert.deepEqual(evicted, [['short', 'a']]);
  assert.equal(cache.get('long'), 'b');
  assert.equal(cache.has('forever'), true);
});

test('iteration, resize, eviction and callback arguments', () => {
  const evicted = [];
  const cache = new QuickLRU({maxSize: 5, onEviction: (...pair) => evicted.push(pair)});
  cache.set('a', 1).set('b', 2).set('c', 3).set('d', 4);
  assert.deepEqual([...cache.entriesAscending()], [['a', 1], ['b', 2], ['c', 3], ['d', 4]]);
  assert.deepEqual([...cache.entriesDescending()], [['d', 4], ['c', 3], ['b', 2], ['a', 1]]);
  assert.deepEqual([...cache.keys()], ['a', 'b', 'c', 'd']);
  assert.deepEqual([...cache.values()], [1, 2, 3, 4]);
  const calls = [];
  const context = {};
  cache.forEach(function (v, k, c) { calls.push([this, v, k, c]); }, context);
  assert.deepEqual(calls[0], [context, 1, 'a', cache]);
  cache.resize(3);
  assert.equal(cache.maxSize, 3);
  assert.deepEqual(evicted, [['a', 1]]);
  assert.throws(() => cache.resize(0), TypeError);
  cache.evict(100);
  assert.deepEqual([...cache], [['d', 4]]);
  assert.deepEqual(evicted, [['a', 1], ['b', 2], ['c', 3]]);
  cache.evict();
  assert.equal(cache.size, 1);
});
