import {test} from 'node:test';
import assert from 'node:assert/strict';
import pRetry, {AbortError, makeRetriable} from '../index.js';

const immediate = {minTimeout: 0};

test('success returns same value and numbers attempts; retries is additional calls', async () => {
  const result = {};
  const calls = [];
  assert.equal(await pRetry(n => { calls.push(n); if (n < 3) throw new Error('no'); return result; }, {retries: 2, ...immediate}), result);
  assert.deepEqual(calls, [1, 2, 3]);
});

test('exhaustion and zero retries report the last original error and all contexts', async () => {
  for (const retries of [0, 2]) {
    const errors = Array.from({length: retries + 1}, () => new Error('failure'));
    const contexts = [];
    await assert.rejects(pRetry(n => {throw errors[n - 1];}, {retries, ...immediate, onFailedAttempt: c => contexts.push(c)}), e => e === errors.at(-1));
    assert.deepEqual(contexts.map(c => [c.error, c.attemptNumber, c.retriesLeft, c.retriesConsumed, c.retryDelay]), errors.map((e, i) => [e, i + 1, retries - i, i, 0]));
  }
});

test('asynchronous hook is awaited before policy and next attempt', async () => {
  const order = [];
  const error = new Error('first');
  const result = await pRetry(n => {order.push(`input${n}`); if (n === 1) throw error; return 42;}, {
    retries: 1, ...immediate,
    async onFailedAttempt(c) {assert.equal(c.error, error); order.push('hook-start'); await Promise.resolve(); order.push('hook-end');},
    async shouldRetry(c) {assert.equal(c.attemptNumber, 1); order.push('policy'); return true;}
  });
  assert.equal(result, 42);
  assert.deepEqual(order, ['input1', 'hook-start', 'hook-end', 'policy', 'input2']);
});

test('policy false and terminal TypeError preserve the error; TypeError awaits hook', async () => {
  for (const error of [new Error('stop'), new TypeError('bad')]) {
    let calls = 0; let finished = false;
    await assert.rejects(pRetry(() => {calls++; throw error;}, {retries: 3, ...immediate, async onFailedAttempt(c) {assert.equal(c.error, error); await Promise.resolve(); finished = true;}, shouldRetry: () => false}), e => e === error && finished);
    assert.equal(calls, 1);
  }
});

test('AbortError unwraps Error or string without further calls', async () => {
  const error = new Error('original');
  let calls = 0;
  await assert.rejects(pRetry(() => {calls++; throw new AbortError(error);}, immediate), e => e === error);
  assert.equal(calls, 1);
  await assert.rejects(pRetry(() => {throw new AbortError('stop');}, immediate), {message: 'stop'});
});

test('signals reject before input and interrupt backoff', async () => {
  const controller = new AbortController(); const reason = new Error('cancel'); let calls = 0;
  controller.abort(reason);
  await assert.rejects(pRetry(() => calls++, {signal: controller.signal}), e => e === reason);
  assert.equal(calls, 0);
  const later = new AbortController();
  await assert.rejects(pRetry(() => {calls++; throw new Error('failure');}, {signal: later.signal, minTimeout: 10000, onFailedAttempt() {setTimeout(() => later.abort(reason), 5);}}), e => e === reason);
  assert.equal(calls, 1);
});

test('validates retry counts before input; null defaults to ten', async () => {
  for (const retries of [-1, 0.1, NaN, -Infinity, '1', false, {}, []]) {
    let called = false;
    await assert.rejects(pRetry(() => {called = true;}, {retries}), TypeError);
    assert.equal(called, false);
  }
  for (const retries of [null, undefined]) {
    let calls = 0;
    await assert.rejects(pRetry(() => {calls++; throw new Error('no');}, {retries, ...immediate}));
    assert.equal(calls, 11);
  }
});

test('infinite retries retain zero delay beyond exponent overflow', async () => {
  let count = 0;
  assert.equal(await pRetry(() => {if (++count <= 1100) throw new Error('again'); return count;}, {retries: Infinity, ...immediate, onFailedAttempt(c) {assert.equal(c.retryDelay, 0); assert.equal(c.retriesLeft, Infinity);}}), 1101);
});

test('backoff grows and caps; waits before next attempt', async () => {
  const delays = []; const start = Date.now();
  await pRetry(n => {if (n < 4) throw new Error('again');}, {retries: 3, minTimeout: 10, factor: 3, maxTimeout: 20, onFailedAttempt(c) {delays.push(c.retryDelay);}});
  assert.deepEqual(delays, [10, 20, 20]);
  assert.ok(Date.now() - start >= 35);
});

test('wrapper retains receiver and arguments on every attempt', async () => {
  const calls = [];
  const object = {value: 4, method: makeRetriable(function (a, b) {calls.push([this, a, b]); if (calls.length === 1) throw new Error('again'); return this.value + a + b;}, {retries: 1, ...immediate})};
  assert.equal(await object.method(2, 3), 9);
  assert.deepEqual(calls, [[object, 2, 3], [object, 2, 3]]);
});
