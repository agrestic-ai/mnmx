import test from 'node:test';
import assert from 'node:assert/strict';
import pMap, {pMapSkip} from './index.js';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

test('preserves input order and indices with bounded parallel work', async () => {
  let active = 0, peak = 0;
  const result = await pMap([30, 5, 15, 1], async (ms, index) => {
    active++; peak = Math.max(peak, active);
    await delay(ms);
    active--;
    return index;
  }, {concurrency: 2});
  assert.deepEqual(result, [0, 1, 2, 3]);
  assert.equal(peak, 2);
});

test('handles empty input, promise values, async sources, and skipped values', async () => {
  assert.deepEqual(await pMap([], x => x), []);
  async function* values() { yield Promise.resolve(1); yield 2; yield 3; }
  assert.deepEqual(await pMap(values(), async x => x === 2 ? pMapSkip : x * 2), [2, 6]);
  assert.deepEqual(await pMap([Promise.resolve(4)], x => x + 1), [5]);
});

test('rejects with original failure by default', async () => {
  const error = new Error('failure');
  await assert.rejects(pMap([1], () => { throw error; }), e => e === error);
});

test('collects all failures in input order despite completion order', async () => {
  const errors = [new Error('first'), new Error('second')];
  const seen = [];
  await assert.rejects(pMap([0, 1, 2], async x => {
    seen.push(x);
    await delay(x === 0 ? 25 : 1);
    if (x < 2) throw errors[x];
    return x;
  }, {concurrency: 3, stopOnError: false}), e => {
    assert.ok(e instanceof AggregateError);
    assert.deepEqual(e.errors, errors);
    return true;
  });
  assert.deepEqual(seen.sort(), [0, 1, 2]);
});

test('rejects invalid mapper and concurrency', async () => {
  await assert.rejects(pMap([], null), TypeError);
  for (const concurrency of [0, -1, 1.5, NaN, -Infinity, '2', null]) {
    await assert.rejects(pMap([], x => x, {concurrency}), TypeError);
  }
});

test('pre-aborted signal rejects with reason without calling mapper', async () => {
  const controller = new AbortController();
  const reason = new Error('cancelled');
  controller.abort(reason);
  let called = false;
  await assert.rejects(pMap([1], () => { called = true; }, {signal: controller.signal}), e => e === reason);
  assert.equal(called, false);
});

test('aborting active work rejects promptly with the reason', async () => {
  const controller = new AbortController();
  const reason = new Error('stop');
  const pending = pMap([1, 2], async x => { await delay(50); return x; }, {concurrency: 1, signal: controller.signal});
  controller.abort(reason);
  await assert.rejects(pending, e => e === reason);
});

test('input promise rejections are collected and do not prevent later work', async () => {
  const reason = new Error('input');
  const seen = [];
  await assert.rejects(pMap([Promise.reject(reason), 2], x => { seen.push(x); return x; }, {concurrency: 1, stopOnError: false}), e => {
    assert.deepEqual(e.errors, [reason]);
    return true;
  });
  assert.deepEqual(seen, [2]);
});
