import test from 'node:test';
import assert from 'node:assert/strict';
import pLimit, {limitFunction} from '../index.js';

const deferred = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return {promise, resolve};
};
const tick = () => new Promise(resolve => setImmediate(resolve));

test('validates construction and assignments', () => {
  for (const value of [0, -1, 1.5, NaN, -Infinity, '2', null, undefined, {}, {concurrency: 0}]) {
    assert.throws(() => pLimit(value), TypeError);
  }
  for (const value of [1, 3, Infinity]) {
    assert.equal(pLimit(value).concurrency, value);
    assert.equal(pLimit({concurrency: value}).concurrency, value);
  }
  const limit = pLimit(2);
  for (const value of [0, -1, 1.5, NaN, '2', null]) {
    assert.throws(() => { limit.concurrency = value; }, TypeError);
    assert.equal(limit.concurrency, 2);
  }
});

test('forwards arguments, adopts results, bounds execution and tracks counts', async () => {
  const limit = pLimit(2);
  const gates = Array.from({length: 5}, deferred);
  let running = 0;
  let peak = 0;
  const started = [];
  const jobs = gates.map((gate, index) => limit(async (n, suffix) => {
    running++;
    peak = Math.max(peak, running);
    started.push(n);
    await gate.promise;
    running--;
    return `${n}${suffix}`;
  }, index, '!'));
  assert.equal(limit.activeCount, 2);
  assert.equal(limit.pendingCount, 3);
  await tick();
  assert.deepEqual(started, [0, 1]);
  for (let i = 0; i < gates.length; i++) {
    gates[i].resolve();
    await tick();
  }
  assert.deepEqual(await Promise.all(jobs), ['0!', '1!', '2!', '3!', '4!']);
  assert.equal(peak, 2);
  assert.equal(limit.activeCount, 0);
  assert.equal(limit.pendingCount, 0);
  assert.equal(await limit((a, b) => a + b, 3, 4), 7);
  assert.equal(await limit(() => Promise.resolve('async')), 'async');
});

test('synchronous and asynchronous failures release capacity', async () => {
  const limit = pLimit(1);
  const first = limit(() => { throw new Error('sync'); });
  const second = limit(() => Promise.reject(new Error('async')));
  const third = limit(() => 'continued');
  const results = await Promise.allSettled([first, second, third]);
  assert.deepEqual(results.map(x => x.status), ['rejected', 'rejected', 'fulfilled']);
  assert.equal(results[0].reason.message, 'sync');
  assert.equal(results[1].reason.message, 'async');
  assert.equal(results[2].value, 'continued');
  assert.equal(limit.activeCount, 0);
});

test('raising and lowering concurrency changes future scheduling without cancelling work', async () => {
  const limit = pLimit(1);
  const gates = Array.from({length: 4}, deferred);
  const started = [];
  const jobs = gates.map((gate, index) => limit(async () => { started.push(index); await gate.promise; return index; }));
  await tick();
  limit.concurrency = 3;
  await tick();
  assert.deepEqual(started, [0, 1, 2]);
  assert.equal(limit.activeCount, 3);
  limit.concurrency = 1;
  gates[0].resolve();
  gates[1].resolve();
  await tick();
  assert.deepEqual(started, [0, 1, 2]);
  gates[2].resolve();
  await tick();
  assert.deepEqual(started, [0, 1, 2, 3]);
  gates[3].resolve();
  assert.deepEqual(await Promise.all(jobs), [0, 1, 2, 3]);
});

test('map accepts iterables, supplies indices, preserves order and handles empty input', async () => {
  const limit = pLimit(2);
  const gates = [deferred(), deferred(), deferred()];
  const result = limit.map(new Set(['a', 'b', 'c']), async (value, index) => {
    await gates[index].promise;
    return `${index}:${value}`;
  });
  gates[1].resolve();
  await tick();
  gates[2].resolve();
  gates[0].resolve();
  assert.deepEqual(await result, ['0:a', '1:b', '2:c']);
  assert.deepEqual(await limit.map([], () => { throw new Error('unexpected'); }), []);
});

test('clear rejects queued work with AbortError and preserves running work', async () => {
  const limit = pLimit({concurrency: 1, rejectOnClear: true});
  const gate = deferred();
  const running = limit(async () => { await gate.promise; return 'done'; });
  let called = false;
  const waiting = [limit(() => { called = true; }), limit(() => { called = true; })];
  const settled = Promise.allSettled(waiting);
  limit.clearQueue();
  assert.equal(limit.activeCount, 1);
  assert.equal(limit.pendingCount, 0);
  const results = await settled;
  assert.ok(results.every(x => x.status === 'rejected' && x.reason.name === 'AbortError'));
  gate.resolve();
  assert.equal(await running, 'done');
  assert.equal(called, false);
  assert.equal(await limit(() => 'new'), 'new');
});

test('limitFunction instances independently limit and forward their arguments', async () => {
  const gate = deferred();
  const calls = [];
  const fn = async (...args) => { calls.push(args); await gate.promise; return args.join(':'); };
  const a = limitFunction(fn, {concurrency: 1});
  const b = limitFunction(fn, {concurrency: 1});
  const results = [a('one', 1), a('two', 2), b('three', 3)];
  await tick();
  assert.deepEqual(calls, [['one', 1], ['three', 3]]);
  gate.resolve();
  assert.deepEqual(await Promise.all(results), ['one:1', 'two:2', 'three:3']);
  assert.deepEqual(calls[2], ['two', 2]);
});
