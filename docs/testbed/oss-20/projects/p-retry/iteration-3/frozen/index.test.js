import {test} from 'node:test';
import assert from 'node:assert/strict';
import pRetry, {AbortError, makeRetriable} from './index.js';

test('success, retry counts, contexts and exhaustion', async () => {
  const attempts = [], contexts = [], failure = new Error('fail');
  const value = {};
  assert.equal(await pRetry(n => { attempts.push(n); if (n < 3) throw failure; return value; }, {retries: 2, minTimeout: 0, onFailedAttempt: async c => { contexts.push(c); await Promise.resolve(); }}), value);
  assert.deepEqual(attempts, [1, 2, 3]);
  assert.deepEqual(contexts.map(({error, attemptNumber, retriesLeft, retriesConsumed, retryDelay}) => [error, attemptNumber, retriesLeft, retriesConsumed, retryDelay]), [[failure, 1, 2, 0, 0], [failure, 2, 1, 1, 0]]);
  let calls = 0;
  await assert.rejects(pRetry(() => { calls++; throw failure; }, {retries: 0, minTimeout: 0, onFailedAttempt: c => assert.equal(c.retriesLeft, 0)}), e => e === failure);
  assert.equal(calls, 1);
  calls = 0;
  await assert.rejects(pRetry(() => { calls++; throw failure; }, {retries: 2, minTimeout: 0}), e => e === failure);
  assert.equal(calls, 3);
});

test('abort, type errors, policy, validation and signals', async () => {
  const original = new Error('original');
  for (const error of [new AbortError(original), new TypeError('bad')]) {
    let calls = 0;
    await assert.rejects(pRetry(() => { calls++; throw error; }, {minTimeout: 0}), e => e === (error instanceof AbortError ? original : error));
    assert.equal(calls, 1);
  }
  let calls = 0;
  await assert.rejects(pRetry(() => { calls++; throw original; }, {minTimeout: 0, shouldRetry: async () => false}), e => e === original);
  assert.equal(calls, 1);
  for (const retries of [-1, 1.2, NaN, '2', {}, -Infinity]) await assert.rejects(pRetry(() => { throw Error('called'); }, {retries}), TypeError);
  const controller = new AbortController(); controller.abort(original);
  await assert.rejects(pRetry(() => { throw Error('called'); }, {signal: controller.signal}), e => e === original);
});

test('hooks are awaited and wrapper preserves this and arguments', async () => {
  const events = []; let count = 0;
  const object = {value: 4, run: makeRetriable(function (x) { events.push('attempt'); if (++count === 1) throw Error('retry'); return this.value + x; }, {minTimeout: 0, onFailedAttempt: async () => { await new Promise(r => setTimeout(r, 5)); events.push('hook'); }})};
  assert.equal(await object.run(3), 7); assert.deepEqual(events, ['attempt', 'hook', 'attempt']);
});
